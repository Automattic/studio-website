<div class="platforms" id="installers">
<article class="platform" data-os="mac">
<h2><img alt="" class="os" src="<?php echo esc_url( get_theme_file_uri( 'assets/product/' ) ); ?>img/i-apple.png"/>macOS</h2>
<a class="btn-wide" data-build="mac-silicon" href="<?php echo esc_url( studio_installer_url( 'mac-silicon' ) ); ?>"><img alt="" class="os" src="<?php echo esc_url( get_theme_file_uri( 'assets/product/' ) ); ?>img/i-apple.png"/><span data-primary-label>Download for Apple silicon</span></a>
<div class="others">
<h3>Other downloads</h3>
<ul>
<li><a data-build="mac-intel" href="<?php echo esc_url( studio_installer_url( 'mac-intel' ) ); ?>"><span data-alternate-label="">Mac with Intel</span><svg aria-hidden="true" class="icon light lg"><use href="#i-download"></use></svg></a></li>
<li><button aria-label="Copy Homebrew command" data-copy="brew install --cask wordpress-studio" type="button"><span>Homebrew</span><span class="hint"><code>brew install --cask wordpress-studio</code><svg aria-hidden="true" class="icon light md"><use href="#i-copy"></use></svg></span></button></li>
</ul>
</div>
<p class="req">Requires macOS 13 or later</p>
</article>
<article class="platform" data-os="windows">
<h2><img alt="" class="os" src="<?php echo esc_url( get_theme_file_uri( 'assets/product/' ) ); ?>img/i-windows.png"/>Windows</h2>
<a class="btn-wide" data-build="windows-x64" href="<?php echo esc_url( studio_installer_url( 'windows-x64' ) ); ?>"><img alt="" class="os" src="<?php echo esc_url( get_theme_file_uri( 'assets/product/' ) ); ?>img/i-windows.png"/>Download for Windows</a>
<div class="others">
<h3>Other downloads</h3>
<ul>
<li><a data-build="windows-arm64" href="<?php echo esc_url( studio_installer_url( 'windows-arm64' ) ); ?>"><span data-alternate-label="">Windows on ARM</span><svg aria-hidden="true" class="icon light lg"><use href="#i-download"></use></svg></a></li>
<li><a href="https://apps.microsoft.com/detail/9pntbl35pzvs" rel="noopener" target="_blank">Microsoft Store <svg aria-hidden="true" class="icon light lg"><use href="#i-external"></use></svg></a></li>
</ul>
</div>
<p class="req">Requires Windows 10 or 11</p>
</article>
<article class="platform" data-os="linux">
<h2><img alt="" class="os" src="<?php echo esc_url( get_theme_file_uri( 'assets/product/' ) ); ?>img/i-linux.png"/>Linux</h2>
<a class="btn-wide" data-build="linux-x64" href="<?php echo esc_url( studio_installer_url( 'linux-x64' ) ); ?>"><img alt="" class="os" src="<?php echo esc_url( get_theme_file_uri( 'assets/product/' ) ); ?>img/i-linux.png"/>Download for Linux</a>
<div class="others">
<h3>Other downloads</h3>
<ul>
<li><a data-build="linux-arm64" href="<?php echo esc_url( studio_installer_url( 'linux-arm64' ) ); ?>"><span data-alternate-label="">Linux on ARM</span><svg aria-hidden="true" class="icon light lg"><use href="#i-download"></use></svg></a></li>
<li><a href="/developers/"><span>Fedora, Arch and others</span><span class="hint">Install with the CLI <svg aria-hidden="true" class="icon light lg"><use href="#i-arrow"></use></svg></span></a></li>
</ul>
</div>
<p class="req">Requires Debian or Ubuntu, 64-bit</p>
</article>
</div>

<script>
// Run beside the cards so they do not reflow when the deferred scripts arrive.
( function () {
	const { os, ready } = studioPlatform;
	if ( ! os ) return;
	const cards = document.currentScript.previousElementSibling;
	const card = cards.querySelector( '.platform[data-os="' + os + '"]' );
	card.classList.add( 'detected' );
	if ( card !== cards.firstElementChild ) cards.prepend( card );
	const primary = card.querySelector( '.btn-wide' );
	primary.classList.add( 'solid' );
	ready.then( ( { index, chooseMac } ) => {
		if ( os === 'mac' && ! chooseMac ) {
			primary.querySelector( '[data-primary-label]' ).textContent = 'Download for macOS';
		}
		if ( index === 0 ) return;
		// Both links are already in the page. Swap their destinations together.
		const other = card.querySelector( '.others [data-build]' );
		[ primary.href, other.href ] = [ other.href, primary.href ];
		[ primary.dataset.build, other.dataset.build ] = [ other.dataset.build, primary.dataset.build ];
		const alternatives = { mac: 'Mac with Apple silicon', windows: 'Windows on x64', linux: 'Linux on x64' };
		other.querySelector( '[data-alternate-label]' ).textContent = alternatives[ os ];
	} );
} )();
</script>
