import {
	countProposals,
	deleteProposal,
	findProposal,
	findProposalByUrl,
	findRemix,
	insertProposal,
	insertRemix,
	listProposals,
	listRemixes,
	listWaiting,
	updateRemix,
} from './lib/db.js';
import { REVIEW_PAGE } from './lib/review-page.js';
import { deleteParts, putParts, readParts } from './lib/storage.js';
import { checkBundle } from './lib/zip.js';

export const MAX_BUNDLE_BYTES = 50 * 1024 * 1024;
const MAX_SCREENSHOT_BYTES = 2 * 1024 * 1024;
const MAX_PROPOSALS = 300;
const SCREENSHOT_TYPES = [ 'image/png', 'image/jpeg', 'image/webp' ];
const ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
// Every site belongs to the team: our starters, and the proposals it approved.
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

async function sameSecret( a, b ) {
	if ( ! a || ! b ) {
		return false;
	}
	const digest = async ( text ) => new Uint8Array( await crypto.subtle.digest( 'SHA-256', new TextEncoder().encode( text ) ) );
	const [ x, y ] = await Promise.all( [ digest( a ), digest( b ) ] );
	return x.every( ( byte, i ) => byte === y[ i ] );
}

/** The error response unless the request carries the team's key. */
async function teamOnly( request, env ) {
	const token = request.headers.get( 'Authorization' )?.match( /^Bearer\s+(\S+)$/i )?.[ 1 ];
	if ( await sameSecret( token, env.ADMIN_TOKEN ) ) {
		return null;
	}
	return error( token ? 403 : 401, 'forbidden', 'Only the WordPress Studio team can do this.' );
}

function cleanTitle( value ) {
	return typeof value === 'string' ? value.trim().replace( /\s+/g, ' ' ).slice( 0, 200 ) : '';
}

function readMetadata( request ) {
	let title;
	try {
		title = cleanTitle( decodeURIComponent( request.headers.get( 'X-Remix-Title' ) ?? '' ) );
	} catch {
		return { problem: 'X-Remix-Title must be URI-encoded.' };
	}
	if ( ! title ) {
		return { problem: 'X-Remix-Title is required.' };
	}
	return { title, previewUrl: publicUrl( request.headers.get( 'X-Remix-Preview-Url' ) ) };
}

/** An https link to a public host, or null: no addresses, no localhost, no credentials. */
function publicUrl( value ) {
	try {
		const url = new URL( value );
		const host = url.hostname;
		const local = host === 'localhost' || host.endsWith( '.localhost' ) || ! host.includes( '.' );
		const address = /^[\d.]+$/.test( host ) || host.startsWith( '[' );
		return url.protocol === 'https:' && ! local && ! address && ! url.username && value.length <= 500 ? url.href : null;
	} catch {
		return null;
	}
}

async function readBody( message, limit ) {
	if ( Number( message.headers.get( 'Content-Length' ) ) > limit ) {
		return null;
	}
	const bytes = new Uint8Array( await message.arrayBuffer() );
	return bytes.byteLength > limit ? null : bytes;
}

const tooLarge = ( limit ) => error( 413, 'too_large', `The bundle is limited to ${ limit / 1024 / 1024 } MiB.` );

/** Checks and stores a bundle as a new site, or in place of an existing one's. */
async function store( env, bytes, { id, title, previewUrl, existing } ) {
	const problem = await checkBundle( bytes );
	if ( problem ) {
		return error( 422, 'invalid_bundle', problem );
	}
	const remix = { id: id ?? newId(), userId: TEAM, title, previewUrl, size: bytes.byteLength, now: Date.now() };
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

/** Our own starter sites: the team uploads a bundle, or replaces one. */
async function upload( request, env, id ) {
	const existing = id ? await findRemix( env.DB, id ) : null;
	if ( id && ! existing ) {
		return error( 404, 'not_found', 'There is no site with this id.' );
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
	return store( env, bytes, { id, ...metadata, existing } );
}

async function uploadScreenshot( request, env, id ) {
	const remix = await findRemix( env.DB, id );
	if ( ! remix || remix.removed ) {
		return remix ? gone() : error( 404, 'not_found', 'There is no site with this id.' );
	}
	const type = ( request.headers.get( 'Content-Type' ) ?? '' ).split( ';' )[ 0 ].trim().toLowerCase();
	if ( ! SCREENSHOT_TYPES.includes( type ) ) {
		return error( 415, 'unsupported_media_type', 'Send a PNG, JPEG or WebP image.' );
	}
	const bytes = await readBody( request, MAX_SCREENSHOT_BYTES );
	if ( ! bytes ) {
		return error( 413, 'too_large', `The screenshot is limited to ${ MAX_SCREENSHOT_BYTES / 1024 / 1024 } MiB.` );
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

function categoryList( names ) {
	const list = [ ...new Set( names.map( ( name ) => ( typeof name === 'string' ? name.trim() : '' ) ) ) ];
	return list.length <= 5 && list.every( ( name ) => name && name.length <= 30 ) ? list : null;
}

/** The team features or lists a site, or edits how it shows on the showcase. */
async function curate( request, env, id ) {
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
		title: cleanTitle( body.title ) || undefined,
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

async function remove( env, id ) {
	const remix = await findRemix( env.DB, id );
	if ( ! remix ) {
		return error( 404, 'not_found', 'There is no site with this id.' );
	}
	if ( ! remix.removed ) {
		await updateRemix( env.DB, id, { removed: Date.now(), parts: [], screenshot: null, featured: 0, listed: 0 }, Date.now() );
		await deleteParts( env, [ ...remix.parts, ...( remix.screenshot ? [ remix.screenshot ] : [] ) ] );
	}
	return new Response( null, { status: 204 } );
}

/** Anyone proposes a site: its title, a link to its Blueprint bundle, and where to see it. */
async function propose( request, env ) {
	let body;
	try {
		body = await request.json();
	} catch {
		return error( 400, 'invalid_json', 'Send a JSON object.' );
	}
	const title = cleanTitle( body?.title );
	const blueprintUrl = publicUrl( body?.blueprint_url );
	const previewUrl = body?.preview_url ? publicUrl( body.preview_url ) : null;
	if ( ! title || ! blueprintUrl || ( body?.preview_url && ! previewUrl ) ) {
		return error( 400, 'invalid_proposal', 'Send a title, the https link to the site’s Blueprint bundle and, if you like, where to see the site.' );
	}
	const pending = await findProposalByUrl( env.DB, blueprintUrl );
	if ( pending ) {
		return json( { id: pending.id } );
	}
	if ( ( await countProposals( env.DB ) ) >= MAX_PROPOSALS ) {
		return error( 429, 'too_many_proposals', 'Too many sites are waiting for review. Try again in a few days.' );
	}
	const id = newId();
	await insertProposal( env.DB, { id, title, blueprintUrl, previewUrl, now: Date.now() } );
	return json( { id }, 201 );
}

/** The review page's lists: the proposals, and the sites approved but not on the showcase yet. */
async function review( env ) {
	const [ proposals, waiting ] = await Promise.all( [ listProposals( env.DB ), listWaiting( env.DB ) ] );
	return json( {
		proposals: proposals.map( ( proposal ) => ( { ...proposal, created: new Date( proposal.created ).toISOString() } ) ),
		waiting: waiting.map( ( remix ) => listing( env, remix ) ),
	} );
}

/** Downloads the proposal's bundle and keeps a copy as a site, off the showcase until the team lists it. */
async function approve( env, proposalId ) {
	const proposal = await findProposal( env.DB, proposalId );
	if ( ! proposal ) {
		return error( 404, 'not_found', 'There is no proposal with this id.' );
	}
	let response;
	try {
		response = await fetch( proposal.blueprint_url, { redirect: 'follow' } );
	} catch {
		return error( 502, 'unreachable', 'The Blueprint could not be downloaded. Is its link still up?' );
	}
	if ( ! response.ok ) {
		return error( 502, 'unreachable', `The Blueprint link answered ${ response.status }. Is it still up?` );
	}
	const bytes = await readBody( response, MAX_BUNDLE_BYTES );
	if ( ! bytes ) {
		return tooLarge( MAX_BUNDLE_BYTES );
	}
	const result = await store( env, bytes, { title: proposal.title, previewUrl: proposal.preview_url } );
	if ( result.ok ) {
		await deleteProposal( env.DB, proposalId );
	}
	return result;
}

async function discard( env, proposalId ) {
	await deleteProposal( env.DB, proposalId );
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

const reviewPage = () =>
	new Response( REVIEW_PAGE, {
		headers: {
			'Content-Type': 'text/html; charset=utf-8',
			'Cache-Control': 'no-store',
			'Content-Security-Policy':
				"default-src 'self'; img-src 'self' data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'",
			'X-Robots-Tag': 'noindex',
		},
	} );

// The proposal form posts JSON from wordpress.studio, so the browser asks first.
const preflight = () =>
	new Response( null, {
		status: 204,
		headers: {
			'Access-Control-Allow-Origin': '*',
			'Access-Control-Allow-Methods': 'POST',
			'Access-Control-Allow-Headers': 'Content-Type',
			'Access-Control-Max-Age': '86400',
		},
	} );

const notAllowed = () => error( 405, 'method_not_allowed', 'See the WordPress Remix API in remix-store/README.md.' );

async function proposals( request, env, proposalId, approving ) {
	if ( ! proposalId && request.method === 'OPTIONS' ) return preflight();
	if ( ! proposalId && request.method === 'POST' ) return propose( request, env );
	const refused = await teamOnly( request, env );
	if ( refused ) return refused;
	if ( ! proposalId && request.method === 'GET' ) return review( env );
	if ( proposalId && approving && request.method === 'POST' ) return approve( env, proposalId );
	if ( proposalId && ! approving && request.method === 'DELETE' ) return discard( env, proposalId );
	return notAllowed();
}

export default {
	async fetch( request, env ) {
		const url = new URL( request.url );
		const read = request.method === 'GET' || request.method === 'HEAD';
		if ( /^\/review\/?$/.test( url.pathname ) ) {
			return read ? reviewPage() : notAllowed();
		}
		const proposal = url.pathname.match( /^\/api\/remix\/proposals(?:\/([a-z2-9]{12})(\/approve)?)?\/?$/ );
		if ( proposal ) {
			return proposals( request, env, proposal[ 1 ], Boolean( proposal[ 2 ] ) );
		}
		const match = url.pathname.match( /^\/api\/remix(?:\/([a-z2-9]{12})(\.zip|\/screenshot)?)?\/?$/ );
		if ( ! match ) {
			return error( 404, 'not_found', 'There is no such endpoint.' );
		}
		const [ , id, part ] = match;
		if ( read ) {
			if ( ! id ) {
				const remixes = await listRemixes( env.DB );
				return json( { remixes: remixes.map( ( remix ) => listing( env, remix ) ) }, 200, 'public, max-age=60' );
			}
			if ( part ) return file( request, env, id, url, part === '.zip' ? 'zip' : 'screenshot' );
			const remix = await findRemix( env.DB, id );
			if ( ! remix ) return error( 404, 'not_found', 'There is no site with this id.' );
			return remix.removed ? gone() : json( listing( env, remix ), 200, 'public, max-age=60' );
		}
		const refused = await teamOnly( request, env );
		if ( refused ) return refused;
		if ( ! id && request.method === 'POST' ) return upload( request, env );
		if ( part === '/screenshot' && request.method === 'PUT' ) return uploadScreenshot( request, env, id );
		if ( id && ! part && request.method === 'PUT' ) return upload( request, env, id );
		if ( id && ! part && request.method === 'PATCH' ) return curate( request, env, id );
		if ( id && ! part && request.method === 'DELETE' ) return remove( env, id );
		return notAllowed();
	},
};
