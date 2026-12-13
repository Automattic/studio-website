// Bundles live in the Space's app storage, written through the Spacefast API with a key that can
// only reach this Space. An object holds at most 5 MiB, so a bundle is stored as consecutive parts.
// Screenshots are one object.
export const PART_BYTES = 5 * 1024 * 1024;

function objectsUrl( env, id = '' ) {
	const api = env.STORAGE_API_URL || 'https://api.spacefast.com';
	return `${ api }/v1/spaces/${ encodeURIComponent( env.SPACE_ID ) }/storage${ id && `/${ encodeURIComponent( id ) }` }`;
}

function authorization( env ) {
	return { Authorization: `Bearer ${ env.STORAGE_TOKEN }` };
}

async function failure( response, action ) {
	const detail = await response.text().catch( () => '' );
	return new Error( `Storage ${ action } answered ${ response.status } ${ detail.slice( 0, 200 ) }` );
}

/** Stores `bytes` as parts and returns their object ids, in order. */
export async function putParts( env, name, bytes, type = 'application/octet-stream' ) {
	const ids = [];
	try {
		for ( let start = 0, n = 1; start < bytes.byteLength; start += PART_BYTES, n++ ) {
			const url = new URL( objectsUrl( env ) );
			url.searchParams.set( 'filename', `${ name }.${ n }.part` );
			url.searchParams.set( 'public', 'false' );
			const response = await fetch( url, {
				method: 'POST',
				headers: { ...authorization( env ), 'Content-Type': type },
				body: bytes.subarray( start, start + PART_BYTES ),
			} );
			if ( ! response.ok ) {
				throw await failure( response, 'upload' );
			}
			const body = await response.json();
			ids.push( ( body.data ?? body ).id );
		}
	} catch ( error ) {
		await deleteParts( env, ids );
		throw error;
	}
	return ids;
}

/** The parts as one stream. */
export function readParts( env, ids ) {
	let next = 0;
	let reader = null;
	return new ReadableStream( {
		async pull( controller ) {
			for ( ;; ) {
				if ( ! reader ) {
					if ( next >= ids.length ) {
						controller.close();
						return;
					}
					const response = await fetch( objectsUrl( env, ids[ next++ ] ), { headers: authorization( env ) } );
					if ( ! response.ok || ! response.body ) {
						controller.error( await failure( response, 'read' ) );
						return;
					}
					reader = response.body.getReader();
				}
				const { done, value } = await reader.read();
				if ( ! done ) {
					controller.enqueue( value );
					return;
				}
				reader = null;
			}
		},
		cancel() {
			return reader?.cancel();
		},
	} );
}

export async function deleteParts( env, ids ) {
	await Promise.allSettled(
		ids.map( ( id ) => fetch( objectsUrl( env, id ), { method: 'DELETE', headers: authorization( env ) } ) )
	);
}
