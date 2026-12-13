// POST → site → bundle → PUT → DELETE against the local store, then the showcase. BUNDLE and BUNDLE_2 name
// real bundles from `studio export <file>.zip --mode blueprint`; without them the test makes its own.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { start } from '../dev/server.mjs';
import { signTicket } from '../space/lib/ticket.js';

const crcTable = Array.from( { length: 256 }, ( _, n ) => {
	for ( let k = 0; k < 8; k++ ) n = n & 1 ? 0xedb88320 ^ ( n >>> 1 ) : n >>> 1;
	return n >>> 0;
} );
const crc32 = ( bytes ) => ~bytes.reduce( ( c, b ) => crcTable[ ( c ^ b ) & 0xff ] ^ ( c >>> 8 ), -1 ) >>> 0;

function zip( files ) {
	const local = [];
	const central = [];
	let offset = 0;
	for ( const [ name, content ] of Object.entries( files ) ) {
		const data = Buffer.from( content );
		const nameBytes = Buffer.from( name );
		const header = Buffer.alloc( 30 );
		header.writeUInt32LE( 0x04034b50, 0 );
		header.writeUInt16LE( 20, 4 );
		header.writeUInt32LE( crc32( data ), 14 );
		header.writeUInt32LE( data.length, 18 );
		header.writeUInt32LE( data.length, 22 );
		header.writeUInt16LE( nameBytes.length, 26 );
		const entry = Buffer.alloc( 46 );
		entry.writeUInt32LE( 0x02014b50, 0 );
		entry.writeUInt16LE( 20, 4 );
		entry.writeUInt16LE( 20, 6 );
		entry.writeUInt32LE( crc32( data ), 16 );
		entry.writeUInt32LE( data.length, 20 );
		entry.writeUInt32LE( data.length, 24 );
		entry.writeUInt16LE( nameBytes.length, 28 );
		entry.writeUInt32LE( offset, 42 );
		local.push( header, nameBytes, data );
		central.push( entry, nameBytes );
		offset += 30 + nameBytes.length + data.length;
	}
	const directory = Buffer.concat( central );
	const end = Buffer.alloc( 22 );
	end.writeUInt32LE( 0x06054b50, 0 );
	end.writeUInt16LE( central.length / 2, 8 );
	end.writeUInt16LE( central.length / 2, 10 );
	end.writeUInt32LE( directory.length, 12 );
	end.writeUInt32LE( offset, 16 );
	return Buffer.concat( [ ...local, directory, end ] );
}

const blueprint = JSON.stringify( { steps: [] } );
const first = process.env.BUNDLE ? await readFile( process.env.BUNDLE ) : zip( { 'blueprint.json': blueprint, 'content.xml': '<rss/>' } );
// Larger than one 5 MiB storage object, so it is stored in parts.
const second = process.env.BUNDLE_2
	? await readFile( process.env.BUNDLE_2 )
	: zip( { 'blueprint.json': blueprint, 'uploads.zip': randomBytes( 12 * 1024 * 1024 ) } );

let store;
let builder;
let stranger;

before( async () => {
	store = await start();
	builder = await signTicket( 1001, store.env.TICKET_SECRET );
	stranger = await signTicket( 2002, store.env.TICKET_SECRET );
} );
after( () => store.stop() );

function send( method, path, { ticket, body, title = 'Family Farm', preview, type = 'application/zip' } = {} ) {
	const headers = { 'Content-Type': type, 'X-Remix-Title': encodeURIComponent( title ) };
	if ( ticket ) headers.Authorization = `Bearer ${ ticket }`;
	if ( preview ) headers[ 'X-Remix-Preview-Url' ] = preview;
	return fetch( store.origin + path, { method, headers, body } );
}

async function download( url ) {
	const response = await fetch( url );
	assert.equal( response.status, 200 );
	assert.equal( response.headers.get( 'content-type' ), 'application/zip' );
	return Buffer.from( await response.arrayBuffer() );
}


const admin = () => store.env.ADMIN_TOKEN;
const png = Buffer.concat( [ Buffer.from( '89504e470d0a1a0a', 'hex' ), randomBytes( 64 ) ] );

function curate( id, body, token = admin() ) {
	return fetch( `${ store.origin }/api/remix/${ id }`, {
		method: 'PATCH',
		headers: { Authorization: `Bearer ${ token }`, 'Content-Type': 'application/json' },
		body: JSON.stringify( body ),
	} );
}

test( 'round trip', async () => {
	assert.equal( ( await send( 'POST', '/api/remix', { body: first } ) ).status, 401 );
	const expired = await signTicket( 1001, store.env.TICKET_SECRET, { now: Math.floor( Date.now() / 1000 ) - 3600 } );
	assert.equal( ( await send( 'POST', '/api/remix', { ticket: expired, body: first } ) ).status, 401 );
	const forged = await signTicket( 1001, 'another-secret' );
	assert.equal( ( await send( 'POST', '/api/remix', { ticket: forged, body: first } ) ).status, 401 );
	assert.equal( ( await send( 'POST', '/api/remix', { ticket: builder, body: 'not a zip' } ) ).status, 422 );
	const noBlueprint = zip( { 'readme.txt': 'hi' } );
	assert.equal( ( await send( 'POST', '/api/remix', { ticket: builder, body: noBlueprint } ) ).status, 422 );
	assert.equal( ( await send( 'POST', '/api/remix', { ticket: builder, body: first, type: 'text/plain' } ) ).status, 415 );
	const huge = zip( { 'blueprint.json': blueprint, 'big.bin': Buffer.alloc( 51 * 1024 * 1024 ) } );
	assert.equal( ( await send( 'POST', '/api/remix', { ticket: builder, body: huge } ) ).status, 413 );
	assert.equal( store.objects.size, 0 );

	const created = await send( 'POST', '/api/remix', {
		ticket: builder,
		body: first,
		title: 'Family Farm & Co <3',
		preview: 'https://example-preview.wpcomstaging.com/',
	} );
	assert.equal( created.status, 201 );
	const remix = await created.json();
	assert.match( remix.id, /^[a-z2-9]{12}$/ );
	assert.equal( remix.url, `${ store.origin }/remix/${ remix.id }` );

	const site = () => fetch( `${ store.origin }/api/remix/${ remix.id }` );
	const details = await ( await site() ).json();
	assert.equal( details.title, 'Family Farm & Co <3' );
	assert.equal( details.preview_url, 'https://example-preview.wpcomstaging.com/' );
	assert.equal( details.bundle_url, remix.bundle_url );
	assert.equal( details.featured, false );
	assert.match( remix.bundle_url, new RegExp( `^${ store.origin }/api/remix/${ remix.id }\\.zip\\?v=\\d+$` ) );

	assert.deepEqual( await download( remix.bundle_url ), first );
	assert.deepEqual( await download( `${ store.origin }/api/remix/${ remix.id }.zip` ), first );

	assert.equal( ( await send( 'PUT', `/api/remix/${ remix.id }`, { ticket: stranger, body: second } ) ).status, 403 );
	assert.equal( ( await send( 'PUT', '/api/remix/aaaaaaaaaaaa', { ticket: builder, body: second } ) ).status, 404 );
	const replaced = await send( 'PUT', `/api/remix/${ remix.id }`, { ticket: builder, body: second, title: 'Family Farm 3' } );
	assert.equal( replaced.status, 200 );
	const update = await replaced.json();
	assert.equal( update.id, remix.id );
	assert.notEqual( update.bundle_url, remix.bundle_url );
	assert.deepEqual( await download( update.bundle_url ), second );
	assert.equal( store.objects.size, Math.ceil( second.length / ( 5 * 1024 * 1024 ) ) );
	assert.equal( ( await ( await site() ).json() ).title, 'Family Farm 3' );

	const shot = await fetch( `${ store.origin }/api/remix/${ remix.id }/screenshot`, {
		method: 'PUT',
		headers: { Authorization: `Bearer ${ builder }`, 'Content-Type': 'image/png' },
		body: png,
	} );
	assert.equal( shot.status, 200 );
	const { screenshot_url } = await shot.json();
	const image = await fetch( screenshot_url );
	assert.equal( image.headers.get( 'content-type' ), 'image/png' );
	assert.deepEqual( Buffer.from( await image.arrayBuffer() ), png );
	assert.equal( ( await ( await site() ).json() ).screenshot_url, screenshot_url );

	assert.equal( ( await send( 'DELETE', `/api/remix/${ remix.id }`, { ticket: stranger } ) ).status, 403 );
	assert.equal( ( await send( 'DELETE', `/api/remix/${ remix.id }`, { ticket: builder } ) ).status, 204 );
	assert.equal( ( await send( 'DELETE', `/api/remix/${ remix.id }`, { ticket: builder } ) ).status, 204 );
	assert.equal( store.objects.size, 0 );
	assert.equal( ( await site() ).status, 410 );
	assert.equal( ( await fetch( update.bundle_url ) ).status, 410 );
	assert.equal( ( await fetch( screenshot_url ) ).status, 410 );
	assert.equal( ( await send( 'PUT', `/api/remix/${ remix.id }`, { ticket: builder, body: first } ) ).status, 410 );
	assert.equal( ( await fetch( `${ store.origin }/api/remix/zzzzzzzzzzzz` ) ).status, 404 );
	assert.equal( ( await fetch( `${ store.origin }/remix` ) ).status, 404 );
} );

test( 'the showcase lists featured and listed sites only', async () => {
	const starter = await ( await send( 'POST', '/api/remix', { ticket: admin(), body: first, title: 'Bakery starter' } ) ).json();
	const shared = await ( await send( 'POST', '/api/remix', { ticket: builder, body: first, title: 'Lente Magazine' } ) ).json();
	const hidden = await ( await send( 'POST', '/api/remix', { ticket: builder, body: first, title: 'Not listed' } ) ).json();

	assert.equal( ( await curate( shared.id, { listed: true }, builder ) ).status, 403 );
	assert.equal( ( await curate( shared.id, { listed: true } ) ).status, 409 );
	for ( const { id } of [ starter, shared ] ) {
		await fetch( `${ store.origin }/api/remix/${ id }/screenshot`, {
			method: 'PUT',
			headers: { Authorization: `Bearer ${ admin() }`, 'Content-Type': 'image/png' },
			body: png,
		} );
	}
	assert.equal( ( await curate( starter.id, { categories: [ 'Store', 'x'.repeat( 31 ) ] } ) ).status, 400 );
	assert.equal( ( await curate( starter.id, { categories: 'Store' } ) ).status, 200 );
	assert.equal(
		( await curate( starter.id, { featured: 1, description: 'A warm bakery with a menu', categories: [ 'Store', ' Business ', 'Store' ] } ) ).status,
		200
	);
	assert.equal( ( await curate( shared.id, { listed: true } ) ).status, 200 );

	const { remixes } = await ( await fetch( `${ store.origin }/api/remix` ) ).json();
	assert.deepEqual(
		remixes.map( ( remix ) => [ remix.title, remix.featured ] ),
		[ [ 'Bakery starter', true ], [ 'Lente Magazine', false ] ]
	);
	assert.equal( remixes[ 0 ].description, 'A warm bakery with a menu' );
	assert.deepEqual( remixes.map( ( remix ) => remix.categories ), [ [ 'Store', 'Business' ], [] ] );

	assert.equal( ( await send( 'DELETE', `/api/remix/${ shared.id }`, { ticket: admin() } ) ).status, 204 );
	assert.equal( ( await fetch( `${ store.origin }/api/remix/${ shared.id }` ) ).status, 410 );
	const after = await ( await fetch( `${ store.origin }/api/remix` ) ).json();
	assert.deepEqual( after.remixes.map( ( remix ) => remix.title ), [ 'Bakery starter' ] );
	assert.equal( ( await fetch( `${ store.origin }/api/remix/${ hidden.id }` ) ).status, 200 );
} );
