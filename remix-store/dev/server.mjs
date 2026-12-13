// Local stand-in for the WordPress Remix Space, since `sf dev` doesn't run Functions: the worker behind a
// Node server, static files first (as Spacefast serves them), env.DB on SQLite, and the Spacefast
// storage API (5 MiB objects) in memory. `npm run dev` signs a test ticket and prints the admin token to use with curl.
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import worker from '../space/handler.js';
import { signTicket } from '../space/lib/ticket.js';

const root = fileURLToPath( new URL( '../space', import.meta.url ) );
const STATIC = { '.woff2': 'font/woff2', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const OBJECT_LIMIT = 5 * 1024 * 1024;

function d1( file ) {
	const db = new DatabaseSync( file );
	return {
		prepare: ( sql ) => ( {
			bind: ( ...params ) => ( {
				all: async () => ( { results: db.prepare( sql ).all( ...params ).map( ( row ) => ( { ...row } ) ) } ),
			} ),
		} ),
	};
}

function storageApi( objects, request, body ) {
	const match = request.url.match( /^\/v1\/spaces\/[^/]+\/storage(?:\/([a-f0-9]{32}))?(?:\?|$)/ );
	if ( ! match || request.headers.authorization !== `Bearer ${ process.env.STORAGE_TOKEN }` ) {
		return [ 401, { error: 'unauthorized' } ];
	}
	const id = match[ 1 ];
	if ( request.method === 'POST' && ! id ) {
		if ( ! body.length ) return [ 400, { error: 'storage_empty_file' } ];
		if ( body.length > OBJECT_LIMIT ) return [ 413, { error: 'storage_file_too_large' } ];
		const objectId = randomBytes( 16 ).toString( 'hex' );
		objects.set( objectId, body );
		return [ 201, { data: { id: objectId, public: false, size: body.length, contentType: request.headers[ 'content-type' ] } } ];
	}
	if ( id && ! objects.has( id ) ) return [ 404, { error: 'storage_object_not_found' } ];
	if ( request.method === 'GET' && id ) return [ 200, objects.get( id ) ];
	if ( request.method === 'DELETE' && id ) {
		objects.delete( id );
		return [ 204, null ];
	}
	return [ 405, { error: 'method_not_allowed' } ];
}

async function readBody( request ) {
	const chunks = [];
	for await ( const chunk of request ) chunks.push( chunk );
	return Buffer.concat( chunks );
}

/** Starts the store on `port` (0 picks one) and returns its origin, env, storage and a stop(). */
export async function start( { port = 0, db = ':memory:', env: overrides = {} } = {} ) {
	const objects = new Map();
	const env = {
		TICKET_SECRET: 'test-ticket-secret',
		ADMIN_TOKEN: 'test-admin-token',
		STORAGE_TOKEN: 'test-storage-token',
		SPACE_ID: 'spc_local',
		...overrides,
		DB: d1( db ),
	};
	process.env.STORAGE_TOKEN = env.STORAGE_TOKEN;
	const server = http.createServer( async ( request, response ) => {
		try {
			const body = await readBody( request );
			const pathname = request.url.split( '?' )[ 0 ];
			if ( request.url.startsWith( '/v1/spaces/' ) ) {
				const [ status, payload ] = storageApi( objects, request, body );
				const binary = Buffer.isBuffer( payload );
				response.writeHead( status, { 'Content-Type': binary ? 'application/octet-stream' : 'application/json' } );
				response.end( payload === null ? undefined : binary ? payload : JSON.stringify( payload ) );
				return;
			}
			const file = path.join( root, path.normalize( pathname ) );
			const type = STATIC[ path.extname( pathname ) ];
			if ( type && request.method === 'GET' && file.startsWith( root + path.sep ) ) {
				const bytes = await readFile( file ).catch( () => null );
				if ( bytes ) {
					response.writeHead( 200, { 'Content-Type': type } );
					response.end( bytes );
					return;
				}
			}
			const result = await worker.fetch(
				new Request( new URL( request.url, env.STORAGE_API_URL ), {
					method: request.method,
					headers: Object.entries( request.headers ).flatMap( ( [ key, value ] ) => [].concat( value ).map( ( v ) => [ key, v ] ) ),
					body: [ 'GET', 'HEAD' ].includes( request.method ) ? undefined : body,
				} ),
				env
			);
			response.writeHead( result.status, Object.fromEntries( result.headers ) );
			if ( result.body ) {
				for await ( const chunk of result.body ) response.write( chunk );
			}
			response.end();
		} catch ( error ) {
			console.error( error );
			response.writeHead( 500 ).end( 'Internal error' );
		}
	} );
	await new Promise( ( resolve ) => server.listen( port, '127.0.0.1', resolve ) );
	const origin = `http://127.0.0.1:${ server.address().port }`;
	env.STORAGE_API_URL = origin;
	env.PUBLIC_ORIGIN ??= origin;
	return { origin, env, objects, stop: () => new Promise( ( resolve ) => server.close( resolve ) ) };
}

if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {
	const store = await start( {
		port: Number( process.env.PORT ?? 8787 ),
		db: process.env.DB_FILE ?? ':memory:',
	} );
	const ticket = await signTicket( 1, store.env.TICKET_SECRET );
	console.log( `WordPress Remix store on ${ store.origin }\nTicket for user 1 (10 minutes): ${ ticket }\nAdmin token: ${ store.env.ADMIN_TOKEN }` );
}
