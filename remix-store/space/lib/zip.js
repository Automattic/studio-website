// Reads just enough of a zip to check it is a Blueprint bundle, the way WordPress Studio opens one:
// one blueprint.json, at the root or inside a single enclosing folder, holding a JSON object.
const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;
const MAX_BLUEPRINT_BYTES = 1024 * 1024;

function findEndOfCentralDirectory( view ) {
	const stop = Math.max( 0, view.byteLength - 22 - 0xffff );
	for ( let i = view.byteLength - 22; i >= stop; i-- ) {
		if ( view.getUint32( i, true ) === EOCD ) {
			return i;
		}
	}
	return -1;
}

async function inflate( bytes, method ) {
	if ( method === 0 ) {
		return bytes;
	}
	if ( method !== 8 ) {
		throw new Error( 'unsupported compression' );
	}
	const stream = new Blob( [ bytes ] ).stream().pipeThrough( new DecompressionStream( 'deflate-raw' ) );
	return new Uint8Array( await new Response( stream ).arrayBuffer() );
}

/** Null when `bytes` is a Blueprint bundle, otherwise why it isn't. */
export async function checkBundle( bytes ) {
	const view = new DataView( bytes.buffer, bytes.byteOffset, bytes.byteLength );
	if ( bytes.byteLength < 22 || view.getUint32( 0, true ) !== LOCAL ) {
		return 'The upload is not a zip file.';
	}
	const end = findEndOfCentralDirectory( view );
	if ( end < 0 ) {
		return 'The zip file is incomplete.';
	}
	const count = view.getUint16( end + 10, true );
	let offset = view.getUint32( end + 16, true );
	const candidates = [];
	try {
		for ( let n = 0; n < count; n++ ) {
			if ( view.getUint32( offset, true ) !== CENTRAL ) {
				return 'The zip file is damaged.';
			}
			const nameLength = view.getUint16( offset + 28, true );
			const name = new TextDecoder().decode( bytes.subarray( offset + 46, offset + 46 + nameLength ) );
			if ( /^(?:[^/]+\/)?blueprint\.json$/.test( name ) ) {
				candidates.push( {
					name,
					method: view.getUint16( offset + 10, true ),
					compressedSize: view.getUint32( offset + 20, true ),
					size: view.getUint32( offset + 24, true ),
					localOffset: view.getUint32( offset + 42, true ),
				} );
			}
			offset += 46 + nameLength + view.getUint16( offset + 30, true ) + view.getUint16( offset + 32, true );
		}
	} catch {
		return 'The zip file is damaged.';
	}
	const atRoot = candidates.filter( ( entry ) => ! entry.name.includes( '/' ) );
	const chosen = atRoot.length === 1 ? atRoot : candidates;
	if ( chosen.length !== 1 ) {
		return chosen.length ? 'The zip holds more than one blueprint.json.' : 'The zip has no blueprint.json.';
	}
	const entry = chosen[ 0 ];
	if ( entry.size > MAX_BLUEPRINT_BYTES ) {
		return 'blueprint.json is too large.';
	}
	try {
		const local = entry.localOffset;
		if ( view.getUint32( local, true ) !== LOCAL ) {
			return 'The zip file is damaged.';
		}
		const start = local + 30 + view.getUint16( local + 26, true ) + view.getUint16( local + 28, true );
		const raw = await inflate( bytes.subarray( start, start + entry.compressedSize ), entry.method );
		const blueprint = JSON.parse( new TextDecoder().decode( raw ) );
		if ( ! blueprint || typeof blueprint !== 'object' || Array.isArray( blueprint ) ) {
			return 'blueprint.json is not a Blueprint.';
		}
	} catch {
		return 'blueprint.json could not be read.';
	}
	return null;
}
