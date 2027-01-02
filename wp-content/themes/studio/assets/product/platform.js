// Inlined in the product page head. Keep the generic links for unknown and mobile devices.
const studioPlatform = ( function () {
	const hints = navigator.userAgentData;
	const ua = navigator.userAgent || '';
	const platform = hints?.platform || navigator.platform || ua;
	const isMobile = hints?.mobile || /Android|iPhone|iPod|iPad|\bMobile\b/i.test( platform + ' ' + ua ) ||
		( /Mac/i.test( platform ) && navigator.maxTouchPoints > 1 );
	if ( isMobile ) {
		document.documentElement.dataset.mobileDownload = typeof navigator.share === 'function' ? 'share' : 'copy';
	}

	function operatingSystem() {
		if ( isMobile || /CrOS|Chrome OS/i.test( platform + ' ' + ua ) ) return null;
		if ( /Mac/i.test( platform ) ) return 'mac';
		if ( /Win/i.test( platform ) || /Windows NT/i.test( ua ) ) return 'windows';
		if ( /Linux/i.test( platform ) || /Linux/i.test( ua ) ) return 'linux';
		return null;
	}

	const os = operatingSystem();
	if ( os ) document.documentElement.dataset.platform = os;

	// Start client hints here so the installer cards can use them as soon as they render.
	const hintsReady = os && hints?.getHighEntropyValues
		? hints.getHighEntropyValues( [ 'architecture', 'bitness' ] ).catch( () => ( {} ) )
		: Promise.resolve( {} );

	function selectBuild( { architecture, bitness } = {} ) {
		const isArm = /^(arm|arm64|aarch64)$/i.test( architecture || '' );
		const isX86 = /^(x86|x86_64)$/i.test( architecture || '' );
		let index = 0;
		if ( os === 'mac' ) {
			// Apple silicon also reports MacIntel. Only a client hint can distinguish it.
			if ( isX86 ) index = 1;
		} else if ( isArm || ( ! isX86 && /aarch64|arm64/i.test( ua + ' ' + platform ) ) ) {
			index = 1;
		}
		// Safari and Firefox may report MacIntel on either chip. Show both installers there.
		const chooseMac = os === 'mac' && ! isArm && ! isX86;
		// The Linux package requires Debian or Ubuntu, which the OS hint cannot identify.
		const canDownloadFromHero = ( isArm || isX86 ) && ( os === 'mac' || ( os === 'windows' && bitness === '64' ) );
		return { index, chooseMac, canDownloadFromHero };
	}

	return { os, ready: hintsReady.then( selectBuild ) };
} )();
