/*
 * WordPress Remix: fills /remix and a site's page (/remix/<id>, which _redirects serves from /remix/site/) from
 * the WordPress Remix API (Automattic/studio-remix), and sends the proposals from /remix/propose. A
 * WordPress Studio preview's "Build one like this" link opens the same page as
 * /remix/site/?blueprint=<bundle>&preview=<preview>&title=<title>, with the bundle on the preview's own host.
 * Every link keeps the visitor's invite and utm_*.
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

	function httpsUrl( value ) {
		try {
			var url = new URL( value );
			return url.protocol === 'https:' && value.length <= 500 ? url : null;
		} catch ( e ) {
			return null;
		}
	}

	function get( url ) {
		return fetch( url ).then( function ( response ) {
			if ( ! response.ok ) {
				throw response.status;
			}
			return response.json();
		} );
	}

	function card( remix ) {
		var item = document.createElement( 'li' );
		var link = document.createElement( 'a' );
		link.href = within( '/remix/' + remix.id );
		var shot = document.createElement( 'img' );
		shot.alt = '';
		shot.loading = 'lazy';
		shot.src = remix.screenshot_url;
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

	// The showcase: one list per section, and filters for the categories its sites are in (?category= keeps one).
	var lists = document.querySelectorAll( '[data-remixes]' );
	var filters = document.querySelector( '[data-remix-filters]' );
	if ( lists.length ) {
		get( lists[ 0 ].dataset.api ).then( function ( data ) {
			lists.forEach( function ( list ) {
				var featured = list.dataset.remixes === 'featured';
				data.remixes.forEach( function ( remix ) {
					if ( remix.featured === featured ) {
						var item = card( remix );
						item.dataset.categories = JSON.stringify( remix.categories || [] );
						list.appendChild( item );
					}
				} );
			} );
			var counts = {};
			data.remixes.forEach( function ( remix ) {
				( remix.categories || [] ).forEach( function ( name ) {
					counts[ name ] = true;
				} );
			} );
			var names = Object.keys( counts ).sort( function ( a, b ) {
				return a.localeCompare( b );
			} );
			var chosen = params.get( 'category' );
			show( names.indexOf( chosen ) === -1 ? null : chosen );
			if ( filters && names.length ) {
				[ null ].concat( names ).forEach( function ( name ) {
					var button = document.createElement( 'button' );
					button.type = 'button';
					button.textContent = name || 'All';
					button.setAttribute( 'aria-pressed', String( name === chosen || ( ! name && names.indexOf( chosen ) === -1 ) ) );
					button.addEventListener( 'click', function () {
						filters.querySelectorAll( 'button' ).forEach( function ( other ) {
							other.setAttribute( 'aria-pressed', String( other === button ) );
						} );
						show( name );
						var url = new URL( window.location.href );
						if ( name ) {
							url.searchParams.set( 'category', name );
						} else {
							url.searchParams.delete( 'category' );
						}
						history.replaceState( null, '', url );
					} );
					filters.appendChild( button );
				} );
				filters.hidden = false;
			}
			document.documentElement.classList.add( 'remix-loaded' );
		}, function () {
			var note = document.createElement( 'p' );
			note.className = 'remix-status';
			note.setAttribute( 'role', 'status' );
			note.textContent = 'The sites didn’t load. Reload the page to try again.';
			( filters || lists[ 0 ] ).after( note );
		} );
	}

	function show( name ) {
		lists.forEach( function ( list ) {
			var any = false;
			list.querySelectorAll( 'li' ).forEach( function ( item ) {
				item.hidden = !! name && JSON.parse( item.dataset.categories ).indexOf( name ) === -1;
				any = any || ! item.hidden;
			} );
			list.closest( 'section' ).hidden = ! any;
		} );
	}

	// /remix/propose: a community Blueprint, filled from the link a preview's page gives (see the site's page below).
	var form = document.querySelector( '[data-remix-propose]' );
	if ( form ) {
		[ 'title', 'blueprint_url', 'preview_url' ].forEach( function ( name ) {
			var value = params.get( name.replace( '_url', '' ) );
			if ( value ) {
				form.elements[ name ].value = value.slice( 0, 500 );
			}
		} );
		form.addEventListener( 'submit', function ( event ) {
			event.preventDefault();
			var note = form.querySelector( '.remix-status' );
			var button = form.querySelector( 'button' );
			var body = { title: form.elements.title.value, blueprint_url: form.elements.blueprint_url.value };
			if ( form.elements.preview_url.value ) {
				body.preview_url = form.elements.preview_url.value;
			}
			button.disabled = true;
			note.textContent = 'Sending…';
			fetch( form.dataset.api + '/proposals', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify( body ),
			} )
				.then( function ( response ) {
					return response.json().then( function ( data ) {
						if ( ! response.ok ) {
							throw data.message || 'The proposal didn’t go through.';
						}
					} );
				} )
				.then(
					function () {
						form.reset();
						note.textContent = 'Thanks! The WordPress Studio team looks at every proposal before it joins the community Blueprints.';
					},
					function ( reason ) {
						note.textContent = ( typeof reason === 'string' ? reason : 'The proposal didn’t go through.' ) + ' Try again in a moment.';
					}
				)
				.then( function () {
					button.disabled = false;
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
	var copyPrompt = site.querySelector( '[data-remix-copy]' );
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

	// A network failure, or a challenge from the Space's bot protection, is not a removed site.
	function failed( reason ) {
		if ( reason === 404 || reason === 410 ) {
			unavailable();
			return;
		}
		headline( 'This site didn’t load', 'Reload the page to try again.' );
		page.classList.add( 'is-unavailable' );
		open.textContent = 'Try again';
		open.href = window.location.href;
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

	// A WordPress Studio preview's site, from its "Build one like this" link: the bundle is on the preview's host.
	function fromPreview() {
		var blueprint = httpsUrl( params.get( 'blueprint' ) );
		var preview = httpsUrl( params.get( 'preview' ) );
		if ( ! blueprint || ! preview || blueprint.host !== preview.host ) {
			return null;
		}
		return {
			title: ( params.get( 'title' ) || '' ).trim().slice( 0, 200 ) || preview.host,
			url: window.location.href,
			bundle_url: blueprint.href,
			preview_url: preview.href,
		};
	}

	// A WordPress.com preview has no screenshot until the team approves it: it's shown live, as a picture
	// that takes no clicks or focus. Its share link lets the frame in without cookies.
	function showLive( url, title ) {
		var live = shot.querySelector( '[data-remix-live]' );
		var frame = document.createElement( 'iframe' );
		frame.src = url;
		frame.title = title + ', home page';
		frame.loading = 'lazy';
		frame.tabIndex = -1;
		frame.setAttribute( 'sandbox', 'allow-scripts' );
		frame.setAttribute( 'aria-hidden', 'true' );
		live.append( frame );
		live.hidden = false;
		shot.hidden = false;
		function fit() {
			frame.style.transform = 'scale(' + live.clientWidth / frame.offsetWidth + ')';
		}
		fit();
		if ( window.ResizeObserver ) {
			new ResizeObserver( fit ).observe( live );
		}
	}

	function present( remix, ref ) {
		headline( remix.title, 'Made with WordPress Studio. Remix it into a site of your own.' );
		open.href = 'wp-studio://add-site?blueprint_url=' + encodeURIComponent( remix.bundle_url ) + '&ref=' + ref;
		copyPrompt.dataset.remixTitle = remix.title;
		copyPrompt.dataset.remixPage = remix.url;
		copyPrompt.dataset.remixBundle = remix.bundle_url;
		copyPrompt.hidden = false;
		page.classList.add( 'is-ready' );
		var previewUrl = remix.preview_url && httpsUrl( remix.preview_url );
		if ( previewUrl ) {
			var original = shot.querySelector( '[data-remix-original]' );
			original.href = previewUrl.href;
			original.hidden = false;
			shot.querySelector( '[data-remix-host]' ).textContent = previewUrl.host;
		}
		if ( remix.screenshot_url ) {
			var img = shot.querySelector( '[data-remix-shot]' );
			img.src = remix.screenshot_url;
			img.alt = remix.title + ', home page';
			img.hidden = false;
			shot.hidden = false;
		} else if ( previewUrl && /\.wpcomstaging\.com$/.test( previewUrl.host ) ) {
			showLive( previewUrl.href, remix.title );
		}
		if ( /Android|iPhone|iPad|iPod/i.test( navigator.userAgent ) || ( /Macintosh/.test( navigator.userAgent ) && navigator.maxTouchPoints > 1 ) ) {
			say( 'WordPress Studio runs on macOS, Windows and Linux. Open this page on your computer to remix it.' );
		}
	}

	if ( id ) {
		get( site.dataset.api + '/' + id ).then( function ( remix ) {
			present( remix, 'remix' );
		}, failed );
	} else if ( fromPreview() ) {
		var preview = fromPreview();
		present( preview, 'preview' );
		var offer = page.querySelector( '[data-remix-offer]' );
		var propose = offer.querySelector( '[data-remix-propose-link]' );
		var query = new URLSearchParams( keep );
		query.set( 'title', preview.title );
		query.set( 'blueprint', preview.bundle_url );
		query.set( 'preview', preview.preview_url );
		propose.href = '/remix/propose/?' + query;
		offer.hidden = false;
	} else {
		unavailable();
	}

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
