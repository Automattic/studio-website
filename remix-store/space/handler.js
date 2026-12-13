import { findRemix, insertRemix, listRemixes, updateRemix } from './lib/db.js';
import { deleteParts, putParts, readParts } from './lib/storage.js';
import { verifyTicket } from './lib/ticket.js';
import { checkBundle } from './lib/zip.js';

export const MAX_BUNDLE_BYTES = 50 * 1024 * 1024;
const MAX_SCREENSHOT_BYTES = 2 * 1024 * 1024;
const SCREENSHOT_TYPES = [ 'image/png', 'image/jpeg', 'image/webp' ];
const ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
// WordPress Studio's own sites (featured starters) belong to this owner.
const TEAM = '0';

function json( body, status = 200, cache = 'no-store' ) {
	return Response.json( body, { status, headers: { 'Cache-Control': cache, 'Access-Control-Allow-Origin': '*' } } );
}

function error( status, code, message ) {
	return json( { error: code, message }, status );
}

function newId() {
	return Array.from( crypto.getRandomValues( new Uint8Array( 12 ) ), ( n ) => ID_ALPHABET[ n % 32 ] ).join( '' );
}

function origin( env ) {
	return ( env.PUBLIC_ORIGIN || 'https://wordpress.studio' ).replace( /\/$/, '' );
}

// The site's page is on the website; its files are served here, next to the API, at the Space's own address
// (Spacefast doesn't proxy one Space to another, so wordpress.studio can't serve them).
function links( env, remix ) {
	const files = `${ ( env.FILES_ORIGIN || 'https://studio-remix.space.fast' ).replace( /\/$/, '' ) }/api/remix/${ remix.id }`;
	return {
		id: remix.id,
		url: `${ origin( env ) }/remix/${ remix.id }`,
		bundle_url: `${ files }.zip?v=${ remix.updated }`,
		...( remix.screenshot && { screenshot_url: `${ files }/screenshot?v=${ remix.updated }` } ),
	};
}

function bearer( request ) {
	return request.headers.get( 'Authorization' )?.match( /^Bearer\s+(\S+)$/i )?.[ 1 ] ?? null;
}

async function sameSecret( a, b ) {
	if ( ! a || ! b ) {
		return false;
	}
	const digest = async ( text ) => new Uint8Array( await crypto.subtle.digest( 'SHA-256', new TextEncoder().encode( text ) ) );
	const [ x, y ] = await Promise.all( [ digest( a ), digest( b ) ] );
	return x.every( ( byte, i ) => byte === y[ i ] );
}

/** Who is asking: { admin } for the team's token, { userId } for a WordPress.com ticket, or null. */
async function caller( request, env ) {
	const token = bearer( request );
	if ( await sameSecret( token, env.ADMIN_TOKEN ) ) {
		return { admin: true, userId: TEAM };
	}
	const userId = await verifyTicket( token, env.TICKET_SECRET );
	return userId ? { admin: false, userId } : null;
}

/** The remix `id` if `who` may change it, or the error response. */
async function owned( env, who, id ) {
	const remix = await findRemix( env.DB, id );
	if ( ! remix ) {
		return { response: error( 404, 'not_found', 'There is no site with this id.' ) };
	}
	if ( ! who.admin && remix.user_id !== who.userId ) {
		return { response: error( 403, 'forbidden', 'Only the person who shared this site can change it.' ) };
	}
	if ( remix.removed && ! who.admin ) {
		return { response: error( 410, 'removed', 'This site was removed.' ) };
	}
	return { remix };
}

function readMetadata( request ) {
	let title;
	try {
		title = decodeURIComponent( request.headers.get( 'X-Remix-Title' ) ?? '' ).trim().replace( /\s+/g, ' ' );
	} catch {
		return { problem: 'X-Remix-Title must be URI-encoded.' };
	}
	if ( ! title ) {
		return { problem: 'X-Remix-Title is required.' };
	}
	return { title: title.slice( 0, 200 ), previewUrl: httpsUrl( request.headers.get( 'X-Remix-Preview-Url' ) ) };
}

function httpsUrl( value ) {
	try {
		const url = new URL( value );
		return url.protocol === 'https:' && value.length <= 500 ? url.href : null;
	} catch {
		return null;
	}
}

async function readBody( request, limit ) {
	if ( Number( request.headers.get( 'Content-Length' ) ) > limit ) {
		return null;
	}
	const bytes = new Uint8Array( await request.arrayBuffer() );
	return bytes.byteLength > limit ? null : bytes;
}

const tooLarge = ( limit ) => error( 413, 'too_large', `The upload is limited to ${ limit / 1024 / 1024 } MiB.` );

async function upload( request, env, id ) {
	const who = await caller( request, env );
	if ( ! who ) {
		return error( 401, 'invalid_ticket', 'A valid WordPress.com ticket is required.' );
	}
	const { remix: existing, response } = id ? await owned( env, who, id ) : {};
	if ( response ) {
		return response;
	}
	const metadata = readMetadata( request );
	if ( metadata.problem ) {
		return error( 400, 'invalid_metadata', metadata.problem );
	}
	if ( ! /^application\/(zip|octet-stream)\b/i.test( request.headers.get( 'Content-Type' ) ?? '' ) ) {
		return error( 415, 'unsupported_media_type', 'Send the bundle as application/zip.' );
	}
	const bytes = await readBody( request, MAX_BUNDLE_BYTES );
	if ( ! bytes ) {
		return tooLarge( MAX_BUNDLE_BYTES );
	}
	const problem = await checkBundle( bytes );
	if ( problem ) {
		return error( 422, 'invalid_bundle', problem );
	}
	const remix = { id: id ?? newId(), userId: who.userId, ...metadata, size: bytes.byteLength, now: Date.now() };
	try {
		remix.parts = await putParts( env, `${ remix.id }.zip`, bytes );
	} catch ( failure ) {
		console.error( failure );
		return error( 502, 'storage_failed', 'The bundle could not be stored. Try again.' );
	}
	if ( existing ) {
		await updateRemix( env.DB, remix.id, { ...remix, removed: null }, remix.now );
		await deleteParts( env, existing.parts );
	} else {
		await insertRemix( env.DB, remix );
	}
	return json( links( env, { ...existing, id: remix.id, updated: remix.now } ), existing ? 200 : 201 );
}

async function uploadScreenshot( request, env, id ) {
	const who = await caller( request, env );
	if ( ! who ) {
		return error( 401, 'invalid_ticket', 'A valid WordPress.com ticket is required.' );
	}
	const { remix, response } = await owned( env, who, id );
	if ( response ) {
		return response;
	}
	const type = ( request.headers.get( 'Content-Type' ) ?? '' ).split( ';' )[ 0 ].trim().toLowerCase();
	if ( ! SCREENSHOT_TYPES.includes( type ) ) {
		return error( 415, 'unsupported_media_type', 'Send a PNG, JPEG or WebP image.' );
	}
	const bytes = await readBody( request, MAX_SCREENSHOT_BYTES );
	if ( ! bytes ) {
		return tooLarge( MAX_SCREENSHOT_BYTES );
	}
	let parts;
	try {
		parts = await putParts( env, `${ id }.screenshot`, bytes, type );
	} catch ( failure ) {
		console.error( failure );
		return error( 502, 'storage_failed', 'The screenshot could not be stored. Try again.' );
	}
	const now = Date.now();
	await updateRemix( env.DB, id, { screenshot: parts[ 0 ], screenshotType: type }, now );
	if ( remix.screenshot ) {
		await deleteParts( env, [ remix.screenshot ] );
	}
	return json( links( env, { ...remix, screenshot: parts[ 0 ], updated: now } ) );
}

/** The team features or lists a site, or edits how it shows on the showcase. */
function categoryList( names ) {
	const list = [ ...new Set( names.map( ( name ) => ( typeof name === 'string' ? name.trim() : '' ) ) ) ];
	return list.length <= 5 && list.every( ( name ) => name && name.length <= 30 ) ? list : null;
}

async function curate( request, env, id ) {
	const who = await caller( request, env );
	if ( ! who?.admin ) {
		return error( who ? 403 : 401, 'forbidden', 'Only the WordPress Studio team can curate sites.' );
	}
	const remix = await findRemix( env.DB, id );
	if ( ! remix || remix.removed ) {
		return error( 404, 'not_found', 'There is no site with this id.' );
	}
	let body;
	try {
		body = await request.json();
	} catch {
		return error( 400, 'invalid_json', 'Send a JSON object.' );
	}
	const changes = {
		featured: Number.isInteger( body.featured ) && body.featured >= 0 ? body.featured : undefined,
		listed: typeof body.listed === 'boolean' ? Number( body.listed ) : undefined,
		title: typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice( 0, 200 ) : undefined,
		description: typeof body.description === 'string' ? body.description.trim().slice( 0, 300 ) || null : undefined,
		categories: Array.isArray( body.categories ) ? categoryList( body.categories ) : undefined,
	};
	if ( changes.categories === null ) {
		return error( 400, 'invalid_categories', 'Send categories as a list of at most 5 names of at most 30 characters.' );
	}
	if ( ( changes.featured > 0 || changes.listed ) && ! remix.screenshot ) {
		return error( 409, 'no_screenshot', 'Add a screenshot before the site goes on the showcase.' );
	}
	const now = Date.now();
	await updateRemix( env.DB, id, changes, now );
	return json( links( env, { ...remix, updated: now } ) );
}

async function remove( request, env, id ) {
	const who = await caller( request, env );
	if ( ! who ) {
		return error( 401, 'invalid_ticket', 'A valid WordPress.com ticket is required.' );
	}
	const { remix, response } = await owned( env, who, id );
	if ( response?.status === 410 ) {
		return new Response( null, { status: 204 } );
	}
	if ( response ) {
		return response;
	}
	if ( ! remix.removed ) {
		await updateRemix( env.DB, id, { removed: Date.now(), parts: [], screenshot: null, featured: 0, listed: 0 }, Date.now() );
		await deleteParts( env, [ ...remix.parts, ...( remix.screenshot ? [ remix.screenshot ] : [] ) ] );
	}
	return new Response( null, { status: 204 } );
}

async function file( request, env, id, url, kind ) {
	const remix = await findRemix( env.DB, id );
	if ( ! remix || remix.removed || ( kind === 'screenshot' && ! remix.screenshot ) ) {
		return remix?.removed ? gone() : error( 404, 'not_found', 'There is no site with this id.' );
	}
	const pinned = url.searchParams.get( 'v' ) === String( remix.updated );
	const zip = kind === 'zip';
	return new Response( request.method === 'HEAD' ? null : readParts( env, zip ? remix.parts : [ remix.screenshot ] ), {
		headers: {
			'Content-Type': zip ? 'application/zip' : remix.screenshot_type,
			...( zip && { 'Content-Length': String( remix.size ), 'Content-Disposition': `attachment; filename="${ id }.zip"` } ),
			'Cache-Control': pinned ? 'public, max-age=31536000, immutable' : 'public, max-age=60',
			'Access-Control-Allow-Origin': '*',
			'X-Content-Type-Options': 'nosniff',
			'X-Robots-Tag': 'noindex',
		},
	} );
}

const gone = () => error( 410, 'removed', 'This site was removed.' );

function listing( env, remix ) {
	return {
		...links( env, remix ),
		title: remix.title,
		description: remix.description,
		preview_url: remix.preview_url,
		featured: remix.featured > 0,
		categories: remix.categories,
		updated: new Date( remix.updated ).toISOString(),
	};
}

export default {
	async fetch( request, env ) {
		const url = new URL( request.url );
		const read = request.method === 'GET' || request.method === 'HEAD';
		const match = url.pathname.match( /^\/api\/remix(?:\/([a-z2-9]{12})(\.zip|\/screenshot)?)?\/?$/ );
		if ( ! match ) {
			return error( 404, 'not_found', 'There is no such endpoint.' );
		}
		const [ , id, part ] = match;
		if ( ! id ) {
			if ( read ) {
				const remixes = await listRemixes( env.DB );
				return json( { remixes: remixes.map( ( remix ) => listing( env, remix ) ) }, 200, 'public, max-age=60' );
			}
			if ( request.method === 'POST' ) return upload( request, env );
		} else if ( part ) {
			if ( read ) return file( request, env, id, url, part === '.zip' ? 'zip' : 'screenshot' );
			if ( part === '/screenshot' && request.method === 'PUT' ) return uploadScreenshot( request, env, id );
		} else {
			if ( read ) {
				const remix = await findRemix( env.DB, id );
				if ( ! remix ) return error( 404, 'not_found', 'There is no site with this id.' );
				return remix.removed ? gone() : json( listing( env, remix ), 200, 'public, max-age=60' );
			}
			if ( request.method === 'PUT' ) return upload( request, env, id );
			if ( request.method === 'PATCH' ) return curate( request, env, id );
			if ( request.method === 'DELETE' ) return remove( request, env, id );
		}
		return error( 405, 'method_not_allowed', 'See the WordPress Remix API in remix-store/README.md.' );
	},
};
