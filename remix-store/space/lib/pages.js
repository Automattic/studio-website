// WordPress Remix pages, in the website's markup and styles (remix/site.css).
const SITE = 'https://wordpress.studio';

// Tries the deep link, and points at the download when the page is still in front a moment later, as /start does.
const SCRIPT = `
(function () {
  var open = document.querySelector('[data-open]');
  var status = document.querySelector('.start-status');
  if (!open || !status) return;
  var download = document.querySelector('[data-download]').href;
  var timer = null;
  function say(text, link) {
    status.textContent = text;
    if (link) { var a = document.createElement('a'); a.href = download; a.textContent = link; status.appendChild(a); status.appendChild(document.createTextNode(', then come back and remix it.')); }
  }
  function left() { if (timer) { clearTimeout(timer); timer = null; say('Continue in WordPress Studio.'); } }
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) {
    say('WordPress Studio runs on macOS, Windows and Linux. Open this page on your computer to remix it.');
    return;
  }
  window.addEventListener('blur', left);
  document.addEventListener('visibilitychange', function () { if (document.hidden) left(); });
  open.addEventListener('click', function () {
    say('Opening WordPress Studio…');
    clearTimeout(timer);
    timer = setTimeout(function () { timer = null; say('WordPress Studio didn’t open. ', 'Download WordPress Studio'); }, 1500);
  });
})();
`;

const escape = ( text ) =>
	String( text ).replace( /[&<>"']/g, ( c ) => ( { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } )[ c ] );

/** The visitor's invite code and utm_* parameters, kept on every link out of the page. */
export function referral( url ) {
	const utm = new URLSearchParams();
	for ( const [ key, value ] of url.searchParams ) {
		if ( /^utm_[a-z]{1,20}$/.test( key ) && value.length <= 200 ) {
			utm.set( key, value );
		}
	}
	const invite = url.searchParams.get( 'invite' );
	return { utm, invite: invite && /^[A-Za-z0-9_-]{1,64}$/.test( invite ) ? invite : null };
}

export function downloadUrl( { utm, invite } ) {
	const url = new URL( invite ? `${ SITE }/invite/${ invite }` : `${ SITE }/download/` );
	utm.forEach( ( value, key ) => url.searchParams.set( key, value ) );
	return url.href;
}

/** The link to another WordPress Remix page, carrying the visitor's invite and utm_* along. */
function within( path, { utm, invite } ) {
	const query = new URLSearchParams( utm );
	if ( invite ) {
		query.set( 'invite', invite );
	}
	return query.size ? `${ path }?${ query }` : path;
}

function page( { title, description, canonical, index = false, status = 200, body, script = false, ref } ) {
	return new Response(
		`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="${ index ? 'index, follow' : 'noindex, follow' }">
<title>${ escape( title ) }</title>
<meta name="description" content="${ escape( description ) }">
${ canonical ? `<link rel="canonical" href="${ escape( canonical ) }">` : '' }
<meta property="og:title" content="${ escape( title ) }">
<meta property="og:description" content="${ escape( description ) }">
<meta property="og:site_name" content="WordPress Studio">
<link rel="icon" href="${ SITE }/favicon.ico">
<link rel="stylesheet" href="/remix/site.css">
</head>
<body>
<header class="nav">
<p class="logo"><a href="${ SITE }/">WordPress Studio</a></p>
<nav class="nav-links"><ul class="nav-items"><li><a href="${ SITE }/agents/">Agents</a></li><li><a href="${ SITE }/developers/">Developers</a></li><li><a href="${ SITE }/cli/">CLI</a></li><li><a href="${ SITE }/docs/">Docs</a></li></ul></nav>
<div class="nav-actions"><p class="text-link"><a href="https://github.com/Automattic/studio">GitHub</a></p><p class="nav-download"><a href="${ escape( downloadUrl( ref ) ) }" data-download>Download</a></p></div>
</header>
<main>
${ body }
</main>
<footer class="footer">
<p>© Automattic Inc. ${ new Date().getUTCFullYear() }</p>
<ul><li><a href="${ SITE }/agents/">Agents</a></li><li><a href="${ SITE }/developers/">Developers</a></li><li><a href="${ SITE }/cli/">CLI</a></li><li><a href="${ SITE }/docs/">Docs</a></li><li><a href="https://github.com/Automattic/studio">GitHub</a></li><li><a href="https://automattic.com/privacy/">Privacy</a></li></ul>
</footer>
${ script ? `<script>${ SCRIPT }</script>` : '' }
</body>
</html>
`,
		{
			status,
			headers: {
				'Content-Type': 'text/html; charset=utf-8',
				'Cache-Control': 'public, max-age=60',
				...( index ? {} : { 'X-Robots-Tag': 'noindex' } ),
				'Content-Security-Policy':
					"default-src 'none'; style-src 'self'; script-src 'unsafe-inline'; font-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
				'Referrer-Policy': 'strict-origin-when-cross-origin',
			},
		}
	);
}

function card( remix, links, ref ) {
	const host = remix.preview_url ? new URL( remix.preview_url ).host : '';
	return `<li><a href="${ escape( within( `/remix/${ remix.id }`, ref ) ) }"><img class="shot" alt="" loading="lazy" src="${ escape( links.screenshot_url ) }"><span class="label"><strong>${ escape( remix.title ) }</strong>${
		remix.description || host ? `<span>${ escape( remix.description || host ) }</span>` : ''
	}</span></a></li>`;
}

export function showcasePage( remixes, { origin, links, url } ) {
	const ref = referral( url );
	const featured = remixes.filter( ( remix ) => remix.featured );
	const community = remixes.filter( ( remix ) => ! remix.featured );
	const section = ( title, list ) =>
		list.length
			? `<section class="section"><h2 class="section-title">${ title }</h2><ul class="remixes">${ list.map( ( remix ) => card( remix, links( remix ), ref ) ).join( '' ) }</ul></section>`
			: '';
	return page( {
		title: 'WordPress Remix · WordPress Studio',
		description: 'WordPress sites to start from. Remix any of them in WordPress Studio and make it yours.',
		canonical: `${ origin }/remix`,
		index: true,
		ref,
		body: `<section class="hero"><h1 class="display">WordPress Remix<br><em>WordPress sites to start from. Remix any of them in WordPress Studio and make it yours.</em></h1></section>
${ section( 'Featured', featured ) }${ section( 'From the community', community ) }${
			remixes.length ? '' : '<section class="section"><p class="empty">The first sites are on their way.</p></section>'
		}`,
	} );
}

export function remixPage( remix, { links, url } ) {
	const ref = referral( url );
	const open = `wp-studio://add-site?blueprint_url=${ encodeURIComponent( links.bundle_url ) }&ref=remix`;
	const host = remix.preview_url && new URL( remix.preview_url ).host;
	const screenshot = remix.screenshot
		? `<img alt="${ escape( `${ remix.title }, home page` ) }" src="${ escape( links.screenshot_url ) }">`
		: '';
	const more = `<a href="${ escape( within( '/remix', ref ) ) }">More sites on WordPress Remix</a>`;
	const original = host ? `<a href="${ escape( remix.preview_url ) }" target="_blank" rel="noopener nofollow">See the original site ↗</a>` : '';
	const frame = `<section class="section">${ screenshot && `<div class="frame">${ screenshot }</div>` }<p class="frame-caption">${ more }${ original }</p></section>`;
	return page( {
		title: `${ remix.title } · WordPress Remix`,
		description: `Remix ${ remix.title } in WordPress Studio and make it yours.`,
		canonical: links.url,
		index: Boolean( remix.listed ),
		script: true,
		ref,
		body: `<section class="hero"><h1 class="display">${ escape( remix.title ) }<br><em>Made with WordPress Studio. Remix it into a site of your own.</em></h1>
<div class="ctas"><a class="btn-lg solid" href="${ escape( open ) }" data-open>Remix this site</a><a class="btn-lg outline" href="${ escape( downloadUrl( ref ) ) }">Download WordPress Studio</a></div>
<p class="lede">Its pages, theme and images open in WordPress Studio on your computer, ready to change. None of its accounts or settings come along. WordPress Studio is free for macOS, Windows and Linux.</p>
<p class="start-status" role="status"></p></section>
${ frame }`,
	} );
}

export function unavailablePage( status, url ) {
	const ref = referral( url );
	return page( {
		title: 'This site is no longer available · WordPress Remix',
		description: 'This site is no longer on WordPress Remix.',
		status,
		ref,
		body: `<section class="hero"><h1 class="display">This site is no longer available<br><em>Its builder removed it, or it was never shared.</em></h1>
<div class="ctas"><a class="btn-lg solid" href="${ escape( within( '/remix', ref ) ) }">See more sites</a></div></section>`,
	} );
}
