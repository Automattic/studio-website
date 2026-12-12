/* The static page always contains six direct installer links. OS detection
 * enhances the order and the main actions, including in the exported site. */
( function () {
	'use strict';

	const downloads = '/download/';
	const thanks = '/download/thanks/';
	const assets = new URL( 'img/', document.currentScript.src );
	const platforms = {
		mac: { name: 'macOS', icon: 'apple', builds: [ 'mac-silicon', 'mac-intel' ], alternatives: [ 'Mac with Apple silicon', 'Mac with Intel' ] },
		windows: { name: 'Windows', icon: 'windows', builds: [ 'windows-x64', 'windows-arm64' ], alternatives: [ 'Windows on x64', 'Windows on ARM' ] },
		linux: { name: 'Linux', icon: 'linux', builds: [ 'linux-x64', 'linux-arm64' ], alternatives: [ 'Linux on x64', 'Linux on ARM' ] },
	};
	const hints = navigator.userAgentData;
	const ua = navigator.userAgent || '';
	const platform = hints?.platform || navigator.platform || ua;
	const isMobile = hints?.mobile || /Android|iPhone|iPod|iPad|CrOS|Chrome OS/i.test( platform + ' ' + ua ) ||
		( /Mac/i.test( platform ) && navigator.maxTouchPoints > 1 );

	function operatingSystem() {
		if ( isMobile ) return null;
		if ( /Mac/i.test( platform ) ) return 'mac';
		if ( /Win/i.test( platform ) || /Windows NT/i.test( ua ) ) return 'windows';
		if ( /Linux/i.test( platform ) || /Linux/i.test( ua ) ) return 'linux';
		return null;
	}

	const mobileCopy = document.querySelector( '.home-actions [data-copy]' );
	if ( isMobile && mobileCopy ) {
		mobileCopy.hidden = false;
		const actions = mobileCopy.parentElement;
		const installers = actions.querySelector( '[data-dl="hero"]' );
		actions.prepend( mobileCopy );
		actions.querySelector( '.muted' ).hidden = true;
		installers.className = 'muted';
		installers.textContent = 'All downloads';
	}

	const os = operatingSystem();
	const detected = platforms[ os ];

	function selectBuild( { architecture, bitness } = {} ) {
		if ( ! detected ) return;
		const isArm = /^(arm|arm64|aarch64)$/i.test( architecture || '' );
		const isX86 = /^(x86|x86_64)$/i.test( architecture || '' );
		let index = 0;
		if ( os === 'mac' ) {
			// Apple silicon also reports MacIntel. Only a client hint can distinguish it.
			if ( isX86 ) index = 1;
		} else if ( isArm || ( ! isX86 && /aarch64|arm64/i.test( ua + ' ' + platform ) ) ) {
			index = 1;
		}
		const build = detected.builds[ index ];
		// Safari and Firefox may report MacIntel on either chip. Show both installers there.
		const chooseMac = os === 'mac' && ! isArm && ! isX86;
		// The Linux package requires Debian or Ubuntu, which the OS hint cannot identify.
		const canDownloadFromHero = ( isArm || isX86 ) && ( os === 'mac' || ( os === 'windows' && bitness === '64' ) );
		for ( const link of document.querySelectorAll( '[data-dl="auto"], [data-dl="hero"]' ) ) {
			const isHero = link.dataset.dl === 'hero';
			if ( isHero && ! canDownloadFromHero ) continue;
			// The hero uses the native attachment link and stays on the homepage.
			if ( ! isHero && ! chooseMac ) link.dataset.build = build;
			link.href = chooseMac ? downloads + '#installers' : studioInstallers[ build ];
			link.querySelector( '[data-download-label]' ).textContent = 'Download for ' + detected.name;
			const icon = link.querySelector( 'img.os' );
			icon.src = new URL( 'i-' + detected.icon + '.png', assets );
			icon.hidden = false;
		}
		const card = document.querySelector( '.platform[data-os="' + os + '"]' );
		if ( ! card ) return;
		card.classList.add( 'detected' );
		// Keep the visual order and the keyboard reading order in agreement.
		if ( card !== card.parentElement.firstElementChild ) card.parentElement.prepend( card );
		const primary = card.querySelector( '.btn-wide' );
		primary.classList.add( 'solid' );
		primary.href = studioInstallers[ build ];
		primary.dataset.build = build;
		const primaryLabel = primary.querySelector( '[data-primary-label]' );
		if ( primaryLabel ) primaryLabel.textContent = chooseMac ? 'Download for Apple silicon' : 'Download for macOS';
		const other = card.querySelector( '.others [data-build]' );
		other.dataset.build = detected.builds[ 1 - index ];
		other.href = studioInstallers[ other.dataset.build ];
		other.querySelector( '[data-alternate-label]' ).textContent = detected.alternatives[ 1 - index ];
	}
	selectBuild();
	if ( detected && hints?.getHighEntropyValues ) {
		hints.getHighEntropyValues( [ 'architecture', 'bitness' ] ).then( selectBuild ).catch( () => {} );
	}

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
