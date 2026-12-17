/* The static page always contains six direct installer links. OS detection
 * enhances the order and the main actions, including in the exported site. */
( function () {
	'use strict';

	const downloads = '/download/';
	const thanks = '/download/thanks/';
	const builds = {
		mac: [ 'mac-silicon', 'mac-intel' ],
		windows: [ 'windows-x64', 'windows-arm64' ],
		linux: [ 'linux-x64', 'linux-arm64' ],
	};
	studioPlatform.ready.then( ( { index, chooseMac, canDownloadFromHero } ) => {
		if ( ! studioPlatform.os ) return;
		const build = builds[ studioPlatform.os ][ index ];
		for ( const link of document.querySelectorAll( '[data-dl="auto"], [data-dl="hero"]' ) ) {
			const isHero = link.dataset.dl === 'hero';
			const direct = isHero ? canDownloadFromHero : ! chooseMac;
			// The hero uses the native attachment link and stays on the homepage.
			if ( ! isHero && direct ) link.dataset.build = build;
			link.href = direct ? studioInstallers[ build ] : downloads;
		}
	} );

	// Start a download once, on an intentional same-tab click. Modified clicks,
	// blocked session storage, and browsers without JS keep the native CDN link.
	const intentKey = 'wordpress-studio-installer';
	document.addEventListener( 'click', ( event ) => {
		const link = event.target.closest?.( 'a[data-build]' );
		if ( ! link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ) return;
		const build = link.dataset.build;
		if ( ! Object.hasOwn( studioInstallers, build ) ) return;
		try { sessionStorage.setItem( intentKey, build ); } catch { return; }
		event.preventDefault();
		location.assign( thanks + '?build=' + encodeURIComponent( build ) );
	} );

	if ( location.pathname.replace( /\/?$/, '/' ) === thanks ) {
		const build = new URLSearchParams( location.search ).get( 'build' );
		const retry = document.querySelector( '.confirm .lede a' );
		if ( retry && build && Object.hasOwn( studioInstallers, build ) ) {
			retry.href = studioInstallers[ build ];
			try {
				if ( sessionStorage.getItem( intentKey ) === build ) {
					sessionStorage.removeItem( intentKey );
					const note = retry.closest( 'p' );
					if ( note ) {
						const message = document.createTextNode( 'Your download will begin automatically.' );
						note.replaceChildren( message, document.createElement( 'br' ), retry );
					}
					// Keep the confirmation document and its history entry loaded during the transfer.
					const frame = document.createElement( 'iframe' );
					frame.hidden = true;
					frame.title = 'WordPress Studio installer';
					frame.src = retry.href;
					document.body.append( frame );
				}
			} catch { /* The retry link also works without storage. */ }
		} else if ( retry ) {
			retry.href = downloads;
		}
	}
} )();
