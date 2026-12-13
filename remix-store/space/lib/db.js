// The Space DB (env.DB): MySQL behind D1-shaped calls, and SQLite in the local server, so the SQL suits both.
// Functions have no migration step, so the table is created on first use. Timestamps are milliseconds, hence BIGINT.
// `parts` is the JSON list of storage object ids holding the bundle, in order. `featured` orders our picks
// (0 = not featured); `listed` puts a shared site on the showcase; `categories` is the JSON list of the
// showcase's filters it is under.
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
