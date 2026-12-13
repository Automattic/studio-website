// The team's review page, served at /review: the proposals to approve or discard, then the approved sites to give a
// screenshot and categories and put on the showcase. It holds no data; every call needs the team key, which the page
// asks for once and keeps in the browser.
export const REVIEW_PAGE = String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>WordPress Remix · Review</title>
<style>
	:root { color-scheme: light dark; --bg: #fbfaf7; --text: #111; --muted: #6b6963; --surface: #f0eee8; --line: #e2dfd7; --danger: #b3261e; }
	@media (prefers-color-scheme: dark) { :root { --bg: #111; --text: #f2f0ea; --muted: #9c998f; --surface: #1d1c1a; --line: #2d2b28; --danger: #f2948d; } }
	* { box-sizing: border-box; }
	[hidden] { display: none !important; }
	body { max-width: 960px; margin: 0 auto; padding: 48px 24px 96px; background: var(--bg); color: var(--text); font: 15px/1.5 Inter, system-ui, sans-serif; }
	h1 { margin: 0 0 4px; font-size: 32px; font-weight: 400; letter-spacing: -0.02em; }
	h2 { margin: 48px 0 16px; font-size: 20px; font-weight: 400; }
	p { margin: 0; }
	a { color: inherit; }
	.muted, .empty { color: var(--muted); }
	.item { display: grid; grid-template-columns: 1fr auto; gap: 16px; align-items: start; padding: 20px; margin-bottom: 8px; border-radius: 16px; background: var(--surface); }
	.item h3 { margin: 0 0 4px; font-size: 17px; font-weight: 500; }
	.item .links { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 4px; }
	.item img { display: block; width: 240px; aspect-ratio: 16 / 10; margin-top: 12px; border-radius: 8px; object-fit: cover; object-position: top; }
	.item .fields { display: grid; gap: 8px; margin-top: 12px; max-width: 420px; }
	.actions { display: flex; flex-direction: column; gap: 8px; min-width: 180px; }
	button, input { font: inherit; color: inherit; }
	button { height: 36px; padding: 0 16px; border: 1px solid var(--line); border-radius: 999px; background: transparent; cursor: pointer; }
	button.primary { border-color: var(--text); background: var(--text); color: var(--bg); }
	button.danger { color: var(--danger); }
	button:disabled { opacity: 0.5; cursor: default; }
	input[type="text"], input[type="password"] { width: 100%; height: 36px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); }
	label { display: grid; gap: 4px; color: var(--muted); font-size: 13px; }
	.message { margin-top: 8px; color: var(--danger); }
	header { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; }
	form.key { display: grid; gap: 12px; max-width: 420px; margin-top: 32px; }
	@media (max-width: 640px) { .item { grid-template-columns: 1fr; } .item img { width: 100%; } }
</style>
</head>
<body>
<header>
	<div>
		<h1>WordPress Remix review</h1>
		<p class="muted">Approve or discard proposed sites, then put the approved ones on <a href="https://wordpress.studio/remix/">the showcase</a>.</p>
	</div>
	<button id="forget" hidden type="button">Forget the key</button>
</header>
<form class="key" id="key" hidden>
	<label>Team key<input autocomplete="off" id="key-input" required type="password"></label>
	<button class="primary" type="submit">Continue</button>
	<p class="message" id="key-message" role="alert"></p>
</form>
<main id="lists" hidden>
	<h2>Proposals <span class="muted" id="proposal-count"></span></h2>
	<p class="muted">Approving downloads the site’s Blueprint and keeps a copy here. Nothing goes on the showcase yet.</p>
	<div id="proposals"></div>
	<h2>Approved, not on the showcase yet <span class="muted" id="waiting-count"></span></h2>
	<p class="muted">Add a screenshot of its home page (PNG, JPEG or WebP, up to 2 MB) and up to 5 categories, then put it on the showcase.</p>
	<div id="waiting"></div>
</main>
<script>
( function () {
	'use strict';
	var KEY = 'wordpress-remix-review-key';
	var API = '/api/remix';
	var key = localStorage.getItem( KEY );

	function el( tag, props, children ) {
		var node = document.createElement( tag );
		Object.assign( node, props || {} );
		( children || [] ).forEach( function ( child ) {
			if ( child ) node.append( child );
		} );
		return node;
	}

	function link( text, href ) {
		return /^https:\/\//.test( href || '' ) ? el( 'a', { href: href, textContent: text, target: '_blank', rel: 'noopener noreferrer' } ) : null;
	}

	function call( method, path, body, type ) {
		var headers = { Authorization: 'Bearer ' + key };
		if ( type ) headers[ 'Content-Type' ] = type;
		return fetch( API + path, { method: method, headers: headers, body: body } ).then( function ( response ) {
			if ( response.status === 401 || response.status === 403 ) {
				ask( 'That key didn’t work.' );
				throw new Error( 'The team key was refused.' );
			}
			if ( response.status === 204 ) return null;
			return response.json().then( function ( data ) {
				if ( ! response.ok ) throw new Error( data.message || 'Something went wrong (' + response.status + ').' );
				return data;
			} );
		} );
	}

	function ask( message ) {
		localStorage.removeItem( KEY );
		key = null;
		document.getElementById( 'lists' ).hidden = true;
		document.getElementById( 'forget' ).hidden = true;
		document.getElementById( 'key' ).hidden = false;
		document.getElementById( 'key-message' ).textContent = message || '';
	}

	// Runs an action from a card: its buttons wait, and a failure is said under them.
	function act( card, work ) {
		var buttons = card.querySelectorAll( 'button' );
		var message = card.querySelector( '.message' );
		buttons.forEach( function ( button ) { button.disabled = true; } );
		message.textContent = '';
		return work().then( load, function ( failure ) {
			message.textContent = failure.message;
			buttons.forEach( function ( button ) { button.disabled = false; } );
		} );
	}

	function proposalCard( proposal ) {
		var approve = el( 'button', { className: 'primary', type: 'button', textContent: 'Approve' } );
		var discard = el( 'button', { className: 'danger', type: 'button', textContent: 'Discard' } );
		var card = el( 'article', { className: 'item' }, [
			el( 'div', {}, [
				el( 'h3', { textContent: proposal.title } ),
				el( 'p', { className: 'muted', textContent: 'Proposed ' + new Date( proposal.created ).toLocaleString() } ),
				el( 'p', { className: 'links' }, [ link( 'See the site ↗', proposal.preview_url ), link( 'Blueprint ↗', proposal.blueprint_url ) ] ),
				el( 'p', { className: 'message', role: 'alert' } ),
			] ),
			el( 'div', { className: 'actions' }, [ approve, discard ] ),
		] );
		approve.addEventListener( 'click', function () {
			approve.textContent = 'Downloading…';
			act( card, function () {
				return call( 'POST', '/proposals/' + proposal.id + '/approve' );
			} ).then( function () { approve.textContent = 'Approve'; } );
		} );
		discard.addEventListener( 'click', function () {
			if ( confirm( 'Discard “' + proposal.title + '”?' ) ) {
				act( card, function () { return call( 'DELETE', '/proposals/' + proposal.id ); } );
			}
		} );
		return card;
	}

	function waitingCard( remix ) {
		var shot = el( 'input', { type: 'file', accept: 'image/png,image/jpeg,image/webp' } );
		var categories = el( 'input', { type: 'text', value: remix.categories.join( ', ' ), placeholder: 'Blog, Portfolio' } );
		var list = el( 'button', { className: 'primary', type: 'button', textContent: 'Put on the showcase' } );
		var save = el( 'button', { type: 'button', textContent: 'Save' } );
		var remove = el( 'button', { className: 'danger', type: 'button', textContent: 'Remove' } );
		var card = el( 'article', { className: 'item' }, [
			el( 'div', {}, [
				el( 'h3', { textContent: remix.title } ),
				el( 'p', { className: 'links' }, [ link( 'Its page ↗', remix.url ), link( 'See the site ↗', remix.preview_url ), link( 'Blueprint ↗', remix.bundle_url ) ] ),
				remix.screenshot_url ? el( 'img', { src: remix.screenshot_url, alt: '' } ) : el( 'p', { className: 'muted', textContent: 'No screenshot yet.' } ),
				el( 'div', { className: 'fields' }, [
					el( 'label', {}, [ document.createTextNode( remix.screenshot_url ? 'Replace the screenshot' : 'Screenshot' ), shot ] ),
					el( 'label', {}, [ document.createTextNode( 'Categories, separated by commas' ), categories ] ),
				] ),
				el( 'p', { className: 'message', role: 'alert' } ),
			] ),
			el( 'div', { className: 'actions' }, [ list, save, remove ] ),
		] );
		function update( listed ) {
			return function () {
				var file = shot.files[ 0 ];
				var upload = file ? call( 'PUT', '/' + remix.id + '/screenshot', file, file.type ) : Promise.resolve();
				var names = categories.value.split( ',' ).map( function ( name ) { return name.trim(); } ).filter( Boolean );
				return upload.then( function () {
					var changes = { categories: names };
					if ( listed ) changes.listed = true;
					return call( 'PATCH', '/' + remix.id, JSON.stringify( changes ), 'application/json' );
				} );
			};
		}
		list.addEventListener( 'click', function () { act( card, update( true ) ); } );
		save.addEventListener( 'click', function () { act( card, update( false ) ); } );
		remove.addEventListener( 'click', function () {
			if ( confirm( 'Remove “' + remix.title + '” and its files? Its page will say it is no longer available.' ) ) {
				act( card, function () { return call( 'DELETE', '/' + remix.id ); } );
			}
		} );
		return card;
	}

	function fill( id, items, make, empty ) {
		var box = document.getElementById( id );
		box.replaceChildren.apply( box, items.length ? items.map( make ) : [ el( 'p', { className: 'empty', textContent: empty } ) ] );
		document.getElementById( id.replace( /s$/, '' ) + '-count' ).textContent = items.length ? '(' + items.length + ')' : '';
	}

	function load() {
		if ( ! key ) {
			ask();
			return Promise.resolve();
		}
		return call( 'GET', '/proposals' ).then( function ( data ) {
			fill( 'proposals', data.proposals, proposalCard, 'No proposals waiting.' );
			fill( 'waiting', data.waiting, waitingCard, 'Nothing waiting.' );
			document.getElementById( 'key' ).hidden = true;
			document.getElementById( 'lists' ).hidden = false;
			document.getElementById( 'forget' ).hidden = false;
		}, function ( failure ) {
			if ( key ) document.getElementById( 'key-message' ).textContent = failure.message;
		} );
	}

	document.getElementById( 'key' ).addEventListener( 'submit', function ( event ) {
		event.preventDefault();
		key = document.getElementById( 'key-input' ).value.trim();
		localStorage.setItem( KEY, key );
		document.getElementById( 'key-input' ).value = '';
		load();
	} );
	document.getElementById( 'forget' ).addEventListener( 'click', function () { ask(); } );
	load();
} )();
</script>
</body>
</html>
`;
