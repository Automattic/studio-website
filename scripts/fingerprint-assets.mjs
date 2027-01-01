import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative } from 'node:path';

const publicAssetRoots = [
	'wp-content/themes/studio',
	'wp-content/plugins/studio-docs',
	'wp-content/uploads',
];
const publicAssetTypes = new Set( [
	'.avif', '.css', '.gif', '.ico', '.jpeg', '.jpg', '.js', '.mjs', '.png', '.svg', '.webp', '.woff', '.woff2',
] );
const htmlMediaTags = /<style\b[^>]*>[\s\S]*?<\/style\s*>|<(?:a|img|link|meta|script|source|video)\b(?:[^<>"']|"[^"]*"|'[^']*')*>/gi;
const publicAssetUrl = /(?<=[\s"'(,=])(?:https:\/\/wordpress\.studio)?(\/wp-content\/[^\s"'(),?#<>]+)/g;

function filesUnder( directory ) {
	return readdirSync( directory, { recursive: true, withFileTypes: true } )
		.filter( ( entry ) => entry.isFile() )
		.map( ( entry ) => join( entry.parentPath, entry.name ) )
		.sort();
}

/**
 * Keep WordPress's original paths available, and let browsers use immutable copies of the same public
 * files. Fingerprint each tree so that relative references in CSS and JS stay in the same version.
 */
export function fingerprintAssets( dist ) {
	const assetUrls = new Map();
	const pages = filesUnder( dist ).filter( ( file ) => extname( file ) === '.html' );
	for ( const root of publicAssetRoots ) {
		const directory = join( dist, root );
		if ( ! existsSync( directory ) ) {
			continue;
		}
		const files = filesUnder( directory ).filter( ( file ) => publicAssetTypes.has( extname( file ) ) );
		const hash = createHash( 'sha256' );
		const fontHashes = new Map();
		for ( const file of files ) {
			hash.update( relative( dist, file ) + '\0' );
			const digest = createHash( 'sha256' ).update( readFileSync( file ) ).digest();
			hash.update( digest );
			if ( extname( file ) === '.woff2' ) {
				fontHashes.set( file, digest.toString( 'hex' ).slice( 0, 16 ) );
			}
		}
		const fingerprint = hash.digest( 'hex' ).slice( 0, 16 );
		for ( const file of files ) {
			const path = relative( dist, file ).replaceAll( '\\', '/' );
			const writeAsset = ( version ) => {
				const url = `/site-assets/${version}/${path.slice( 'wp-content/'.length )}`;
				const copy = join( dist, url.slice( 1 ) );
				mkdirSync( dirname( copy ), { recursive: true } );
				copyFileSync( file, copy );
				return url;
			};
			// Keep relative CSS references working in the tree. HTML preloads and inline
			// @font-face rules can reuse the same font even when other theme files change.
			const versioned = writeAsset( fingerprint );
			assetUrls.set( '/' + path, fontHashes.has( file ) ? writeAsset( fontHashes.get( file ) ) : versioned );
		}
	}
	for ( const file of pages ) {
		const html = readFileSync( file, 'utf8' );
		const output = html.replace( htmlMediaTags, ( tag ) => {
			// Social crawlers need a fully qualified image URL. Page assets
			// stay root-relative so previews use their own copy of the files.
			const shareImage = /^<meta\s/i.test( tag ) && /(?:property|name)=["'](?:og|twitter):image["']/i.test( tag );
			return tag.replace( publicAssetUrl, ( url, pathname ) => {
				const versioned = assetUrls.get( pathname );
				if ( ! versioned ) return url;
				return shareImage ? 'https://wordpress.studio' + versioned : versioned;
			} );
		} );
		if ( output !== html ) {
			writeFileSync( file, output );
		}
	}
	return assetUrls.size;
}
