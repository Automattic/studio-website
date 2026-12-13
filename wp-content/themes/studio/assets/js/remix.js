/*
 * WordPress Remix: fills /remix and a site's page (/remix/<id>, which _redirects serves from /remix/site/) from
 * the WordPress Remix API (remix-store/ in this repository). Every link keeps the visitor's invite and utm_*.
 */
( function () {
	'use strict';

	var params = new URLSearchParams( window.location.search );
	var keep = new URLSearchParams();
	params.forEach( function ( value, key ) {
		if ( /^utm_[a-z]{1,20}$/.test( key ) && value.length <= 200 ) {
			keep.set( key, value );
		}
	} );
	var invite = params.get( 'invite' );
	if ( invite && /^[A-Za-z0-9_-]{1,64}$/.test( invite ) ) {
		keep.set( 'invite', invite );
	} else {
		invite = null;
	}

	function within( path ) {
		return keep.size ? path + '?' + keep : path;
	}

	function download() {
		var utm = new URLSearchParams( keep );
		utm.delete( 'invite' );
		var path = invite ? '/invite/' + invite : '/download/';
		return utm.size ? path + '?' + utm : path;
	}

	// The site's files are served next to the API, which is wordpress.studio itself once live.
	function file( api, url ) {
		var at = new URL( url );
		return new URL( at.pathname + at.search, new URL( api, window.location.href ) ).href;
	}

	function get( url ) {
		return fetch( url ).then( function ( response ) {
			if ( ! response.ok ) {
				throw response.status;
			}
			return response.json();
		} );
	}

	function card( api, remix ) {
		var item = document.createElement( 'li' );
		var link = document.createElement( 'a' );
		link.href = within( '/remix/' + remix.id );
		var shot = document.createElement( 'img' );
		shot.alt = '';
		shot.loading = 'lazy';
		shot.src = file( api, remix.screenshot_url );
		var label = document.createElement( 'span' );
		label.className = 'label';
		var title = document.createElement( 'strong' );
		title.textContent = remix.title;
		label.appendChild( title );
		if ( remix.description ) {
			var description = document.createElement( 'span' );
			description.textContent = remix.description;
			label.appendChild( description );
		}
		link.append( shot, label );
		item.appendChild( link );
		return item;
	}

	var lists = document.querySelectorAll( '[data-remixes]' );
	if ( lists.length ) {
		get( lists[ 0 ].dataset.api ).then( function ( data ) {
			lists.forEach( function ( list ) {
				var featured = list.dataset.remixes === 'featured';
				var remixes = data.remixes.filter( function ( remix ) {
					return remix.featured === featured;
				} );
				remixes.forEach( function ( remix ) {
					list.appendChild( card( list.dataset.api, remix ) );
				} );
				list.closest( 'section' ).hidden = ! remixes.length;
			} );
		} );
	}

	var site = document.querySelector( '[data-remix-site]' );
	if ( ! site ) {
		return;
	}
	var page = site.closest( '#page-remix-site' ) || document.body;
	var heading = page.querySelector( 'h1' );
	var status = page.querySelector( '.remix-status' );
	var open = site.querySelector( '[data-remix-open]' );
	var downloadLink = site.querySelector( '[data-remix-download]' );
	var shot = page.querySelector( '.remix-shot' );
	var id = ( window.location.pathname.match( /^\/remix\/([a-z2-9]{12})\/?$/ ) || [] )[ 1 ];

	downloadLink.href = download();
	page.querySelectorAll( '[data-remix-more]' ).forEach( function ( link ) {
		link.href = within( '/remix/' );
	} );

	function headline( title, line ) {
		heading.textContent = title;
		var em = document.createElement( 'em' );
		em.textContent = line;
		heading.append( document.createElement( 'br' ), em );
		document.title = title + ' · WordPress Remix';
	}

	function unavailable() {
		headline( 'This site is no longer available', 'Its builder removed it, or it was never shared.' );
		page.classList.add( 'is-unavailable' );
		open.textContent = 'See more sites';
		open.href = within( '/remix/' );
		downloadLink.hidden = true;
	}

	function say( text, linkText ) {
		status.textContent = text;
		if ( linkText ) {
			var a = document.createElement( 'a' );
			a.href = download();
			a.textContent = linkText;
			status.append( a, ', then come back and remix it.' );
		}
	}

	if ( ! id ) {
		unavailable();
		return;
	}

	get( site.dataset.api + '/' + id ).then( function ( remix ) {
		headline( remix.title, 'Made with WordPress Studio. Remix it into a site of your own.' );
		open.href = 'wp-studio://add-site?blueprint_url=' + encodeURIComponent( remix.bundle_url ) + '&ref=remix';
		page.classList.add( 'is-ready' );
		if ( remix.screenshot_url ) {
			var img = shot.querySelector( '[data-remix-shot]' );
			img.src = file( site.dataset.api, remix.screenshot_url );
			img.alt = remix.title + ', home page';
			shot.hidden = false;
		}
		if ( remix.preview_url ) {
			var original = shot.querySelector( '[data-remix-original]' );
			original.href = remix.preview_url;
			original.hidden = false;
			shot.hidden = false;
		}
		if ( /Android|iPhone|iPad|iPod/i.test( navigator.userAgent ) || ( /Macintosh/.test( navigator.userAgent ) && navigator.maxTouchPoints > 1 ) ) {
			say( 'WordPress Studio runs on macOS, Windows and Linux. Open this page on your computer to remix it.' );
		}
	}, unavailable );

	// When the page is still in front a moment after the click, WordPress Studio most likely didn't open.
	var timer = null;
	function left() {
		if ( timer ) {
			clearTimeout( timer );
			timer = null;
			say( 'Continue in WordPress Studio.' );
		}
	}
	window.addEventListener( 'blur', left );
	document.addEventListener( 'visibilitychange', function () {
		if ( document.hidden ) {
			left();
		}
	} );
	open.addEventListener( 'click', function () {
		if ( ! open.href.startsWith( 'wp-studio:' ) ) {
			return;
		}
		say( 'Opening WordPress Studio…' );
		clearTimeout( timer );
		timer = setTimeout( function () {
			timer = null;
			say( 'WordPress Studio didn’t open. ', 'Download WordPress Studio' );
		}, 1500 );
	} );
} )();
