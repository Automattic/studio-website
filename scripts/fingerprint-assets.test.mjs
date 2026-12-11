import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fingerprintAssets } from './fingerprint-assets.mjs';

test( 'fingerprints public asset trees without changing article text or the original files', ( t ) => {
	const dist = mkdtempSync( join( tmpdir(), 'studio-assets-' ) );
	t.after( () => rmSync( dist, { recursive: true, force: true } ) );
	const write = ( path, content ) => {
		const file = join( dist, path );
		mkdirSync( dirname( file ), { recursive: true } );
		writeFileSync( file, content );
	};
	const read = ( path ) => readFileSync( join( dist, path ), 'utf8' );
	const theme = '/wp-content/themes/studio';
	const css = theme + '/assets/site.css';
	const photo = theme + '/assets/img/photo.jpg';
	const screenshot = '/wp-content/uploads/docs/screenshot.webp';
	const prose = `<p>Example: <code>${css}</code></p>`;
	const external = `<img src="https://example.com${photo}">`;
	const html = `
<link rel="stylesheet" href="${css}?ver=1">
<style>body { background-image: url('${photo}'); }</style>
<img src="${photo}" srcset="${photo} 1x, ${screenshot} 2x">
${prose}
${external}
`;
	write( css, 'body { background-image: url(img/photo.jpg); }' );
	write( photo, 'photo' );
	write( screenshot, 'screenshot' );
	write( theme + '/functions.php', 'PHP source' );
	write( 'index.html', html );

	assert.equal( fingerprintAssets( dist ), 3 );
	const rendered = read( 'index.html' );
	const themePrefix = rendered.match( /href="(\/site-assets\/[0-9a-f]+)\/themes/ )[1];
	const uploadsPrefix = rendered.match( /, (\/site-assets\/[0-9a-f]+)\/uploads/ )[1];
	const versionedCss = themePrefix + css.replace( '/wp-content/', '/' );
	const versionedPhoto = themePrefix + photo.replace( '/wp-content/', '/' );
	assert.ok( rendered.includes( `href="${versionedCss}?ver=1"` ) );
	assert.ok( rendered.includes( `url('${versionedPhoto}')` ) );
	assert.ok( rendered.includes( `srcset="${versionedPhoto} 1x, ${uploadsPrefix}/uploads/docs/screenshot.webp 2x"` ) );
	assert.ok( rendered.includes( prose ) );
	assert.ok( rendered.includes( external ) );
	assert.equal( read( versionedCss ), read( css ) );
	assert.equal( read( versionedPhoto ), read( photo ) );
	assert.ok( ! existsSync( join( dist, themePrefix, 'themes/studio/functions.php' ) ) );

	write( photo, 'updated photo' );
	write( 'index.html', html );
	fingerprintAssets( dist );
	assert.ok( ! read( 'index.html' ).includes( themePrefix ) );
	assert.ok( read( 'index.html' ).includes( uploadsPrefix ) );
} );
