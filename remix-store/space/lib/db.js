// The Space DB (env.DB): MySQL behind D1-shaped calls, and SQLite in the local server, so the SQL suits both.
// Functions have no migration step, so the table is created on first use. Timestamps are milliseconds, hence BIGINT.
// `parts` is the JSON list of storage object ids holding the bundle, in order. `featured` orders our picks
// (0 = not featured); `listed` puts a shared site on the showcase; `categories` is the JSON list of the
// showcase's filters it is under. A `proposal` is a site someone suggested, waiting for the team to approve or
// discard it: nothing of it is downloaded until it is approved.
let ready = null;

const FIELDS = {
	title: 'title',
	description: 'description',
	previewUrl: 'preview_url',
	size: 'size',
	parts: 'parts',
	screenshot: 'screenshot',
	screenshotType: 'screenshot_type',
	featured: 'featured',
	listed: 'listed',
	categories: 'categories',
	removed: 'removed',
};

async function query( db, sql, ...params ) {
	const { results } = await db.prepare( sql ).bind( ...params ).all();
	return results ?? [];
}

function schema( db ) {
	ready ??= query(
		db,
		`CREATE TABLE IF NOT EXISTS remix (
			id VARCHAR(12) PRIMARY KEY,
			user_id VARCHAR(20) NOT NULL,
			title VARCHAR(200) NOT NULL,
			description VARCHAR(300),
			preview_url VARCHAR(500),
			size BIGINT NOT NULL,
			parts TEXT NOT NULL,
			screenshot VARCHAR(64),
			screenshot_type VARCHAR(32),
			featured INTEGER NOT NULL DEFAULT 0,
			listed INTEGER NOT NULL DEFAULT 0,
			categories VARCHAR(300),
			created BIGINT NOT NULL,
			updated BIGINT NOT NULL,
			removed BIGINT
		)`
	)
		// Tables created before categories existed get the column; elsewhere this fails as a duplicate.
		.then( () => query( db, 'ALTER TABLE remix ADD COLUMN categories VARCHAR(300)' ).catch( () => {} ) )
		.then( () =>
			query(
				db,
				`CREATE TABLE IF NOT EXISTS proposal (
					id VARCHAR(12) PRIMARY KEY,
					title VARCHAR(200) NOT NULL,
					blueprint_url VARCHAR(500) NOT NULL,
					preview_url VARCHAR(500),
					created BIGINT NOT NULL
				)`
			)
		)
		.catch( ( error ) => {
		ready = null;
		throw error;
	} );
	return ready;
}

// MySQL may return BIGINT columns as strings.
const decode = ( row ) =>
	row && {
		...row,
		parts: JSON.parse( row.parts ),
		categories: row.categories ? JSON.parse( row.categories ) : [],
		size: Number( row.size ),
		featured: Number( row.featured ),
		listed: Number( row.listed ),
		created: Number( row.created ),
		updated: Number( row.updated ),
		removed: row.removed == null ? null : Number( row.removed ),
	};

export async function findRemix( db, id ) {
	await schema( db );
	const [ row ] = await query( db, 'SELECT * FROM remix WHERE id = ?', id );
	return decode( row ) ?? null;
}

/** The showcase: featured sites in their order, then the other listed ones, newest first. */
export async function listRemixes( db ) {
	await schema( db );
	const rows = await query(
		db,
		`SELECT * FROM remix WHERE removed IS NULL AND screenshot IS NOT NULL AND (listed = 1 OR featured > 0)
		ORDER BY featured = 0, featured, updated DESC LIMIT 200`
	);
	return rows.map( decode );
}

export async function insertRemix( db, { id, userId, title, previewUrl, size, parts, now } ) {
	await schema( db );
	await query(
		db,
		'INSERT INTO remix (id, user_id, title, preview_url, size, parts, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
		id,
		userId,
		title,
		previewUrl,
		size,
		JSON.stringify( parts ),
		now,
		now
	);
}

/** Sets the given fields (by their names in FIELDS) and bumps `updated`. */
export async function updateRemix( db, id, changes, now ) {
	const entries = Object.entries( changes ).filter( ( [ key, value ] ) => FIELDS[ key ] && value !== undefined );
	const values = entries.map( ( [ key, value ] ) => ( key === 'parts' || key === 'categories' ? JSON.stringify( value ) : value ) );
	await query(
		db,
		`UPDATE remix SET ${ entries.map( ( [ key ] ) => `${ FIELDS[ key ] } = ?, ` ).join( '' ) }updated = ? WHERE id = ?`,
		...values,
		now,
		id
	);
}

/** Sites the team has yet to put on the showcase: approved proposals, and our own uploads not featured yet. */
export async function listWaiting( db ) {
	await schema( db );
	const rows = await query(
		db,
		'SELECT * FROM remix WHERE removed IS NULL AND listed = 0 AND featured = 0 ORDER BY updated DESC LIMIT 200'
	);
	return rows.map( decode );
}

const decodeProposal = ( row ) => row && { ...row, created: Number( row.created ) };

export async function listProposals( db ) {
	await schema( db );
	return ( await query( db, 'SELECT * FROM proposal ORDER BY created LIMIT 500' ) ).map( decodeProposal );
}

export async function findProposal( db, id ) {
	await schema( db );
	const [ row ] = await query( db, 'SELECT * FROM proposal WHERE id = ?', id );
	return decodeProposal( row ) ?? null;
}

export async function findProposalByUrl( db, blueprintUrl ) {
	await schema( db );
	const [ row ] = await query( db, 'SELECT * FROM proposal WHERE blueprint_url = ?', blueprintUrl );
	return decodeProposal( row ) ?? null;
}

export async function countProposals( db ) {
	await schema( db );
	const [ row ] = await query( db, 'SELECT COUNT(*) AS n FROM proposal' );
	return Number( row?.n ?? 0 );
}

export async function insertProposal( db, { id, title, blueprintUrl, previewUrl, now } ) {
	await schema( db );
	await query(
		db,
		'INSERT INTO proposal (id, title, blueprint_url, preview_url, created) VALUES (?, ?, ?, ?, ?)',
		id,
		title,
		blueprintUrl,
		previewUrl,
		now
	);
}

export async function deleteProposal( db, id ) {
	await schema( db );
	await query( db, 'DELETE FROM proposal WHERE id = ?', id );
}
