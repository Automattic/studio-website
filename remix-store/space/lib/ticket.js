// WordPress.com signs a short-lived HS256 JWT for the signed-in Studio user; the store holds the
// same secret. Claims: sub (WordPress.com user id), aud, iat, exp.
export const TICKET_AUDIENCE = 'wordpress.studio/remix';
const MAX_LIFETIME = 15 * 60;
const LEEWAY = 60;

const encoder = new TextEncoder();

function base64UrlDecode( text ) {
	const base64 = text.replace( /-/g, '+' ).replace( /_/g, '/' );
	return Uint8Array.from( atob( base64 + '='.repeat( ( 4 - ( base64.length % 4 ) ) % 4 ) ), ( c ) =>
		c.charCodeAt( 0 )
	);
}

function base64UrlEncode( bytes ) {
	return btoa( String.fromCharCode( ...new Uint8Array( bytes ) ) )
		.replace( /\+/g, '-' )
		.replace( /\//g, '_' )
		.replace( /=+$/, '' );
}

function hmacKey( secret, usage ) {
	return crypto.subtle.importKey( 'raw', encoder.encode( secret ), { name: 'HMAC', hash: 'SHA-256' }, false, [
		usage,
	] );
}

/** The ticket's user id, or null when the ticket is missing, malformed, expired or not ours. */
export async function verifyTicket( token, secret, now = Math.floor( Date.now() / 1000 ) ) {
	if ( ! token || ! secret ) {
		return null;
	}
	const parts = token.split( '.' );
	if ( parts.length !== 3 ) {
		return null;
	}
	try {
		const header = JSON.parse( new TextDecoder().decode( base64UrlDecode( parts[ 0 ] ) ) );
		if ( header.alg !== 'HS256' ) {
			return null;
		}
		const valid = await crypto.subtle.verify(
			'HMAC',
			await hmacKey( secret, 'verify' ),
			base64UrlDecode( parts[ 2 ] ),
			encoder.encode( `${ parts[ 0 ] }.${ parts[ 1 ] }` )
		);
		if ( ! valid ) {
			return null;
		}
		const claims = JSON.parse( new TextDecoder().decode( base64UrlDecode( parts[ 1 ] ) ) );
		const audiences = [].concat( claims.aud ?? [] );
		const sub = String( claims.sub ?? '' );
		if (
			! audiences.includes( TICKET_AUDIENCE ) ||
			! /^\d{1,20}$/.test( sub ) ||
			! Number.isInteger( claims.exp ) ||
			! Number.isInteger( claims.iat ) ||
			claims.exp < now - LEEWAY ||
			claims.iat > now + LEEWAY ||
			claims.exp - claims.iat > MAX_LIFETIME
		) {
			return null;
		}
		return sub;
	} catch {
		return null;
	}
}

/** Signs a ticket the way WordPress.com will. Local development and tests only. */
export async function signTicket( userId, secret, { now = Math.floor( Date.now() / 1000 ), ttl = 600 } = {} ) {
	const encode = ( value ) => base64UrlEncode( encoder.encode( JSON.stringify( value ) ) );
	const body = `${ encode( { alg: 'HS256', typ: 'JWT' } ) }.${ encode( {
		sub: String( userId ),
		aud: TICKET_AUDIENCE,
		iat: now,
		exp: now + ttl,
	} ) }`;
	const signature = await crypto.subtle.sign( 'HMAC', await hmacKey( secret, 'sign' ), encoder.encode( body ) );
	return `${ body }.${ base64UrlEncode( signature ) }`;
}
