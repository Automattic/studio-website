<?php
/**
 * Studio theme functions.
 *
 * @package studio
 */

require_once __DIR__ . '/inc/product-site.php';

add_action( 'wp_enqueue_scripts', function () {
	if ( studio_is_product_page() || studio_is_docs() ) {
		$wordmark = 'assets/product/wordmark.css';
		wp_enqueue_style( 'studio-wordmark', get_theme_file_uri( $wordmark ), array(), filemtime( get_theme_file_path( $wordmark ) ) );
	}
	if ( studio_is_product_page() ) {
		return;
	}
	$version = wp_get_theme()->get( 'Version' ) . '.' . filemtime( get_parent_theme_file_path( 'style.css' ) );
	wp_enqueue_style(
		'studio-style',
		get_parent_theme_file_uri( 'style.css' ),
		array(),
		$version
	);
	wp_enqueue_script(
		'studio-script',
		get_parent_theme_file_uri( 'assets/js/studio.js' ),
		array(),
		filemtime( get_parent_theme_file_path( 'assets/js/studio.js' ) ),
		array( 'strategy' => 'defer', 'in_footer' => true )
	);
} );

add_action( 'after_setup_theme', function () {
	add_editor_style( array( 'style.css', 'assets/product/wordmark.css' ) );
} );

add_action( 'init', function () {
	register_block_type( get_parent_theme_file_path( 'blocks/blueprint-button' ) );
} );

/**
 * Marketing and docs share the theme's icons. Hosted previews manage the root icon URLs
 * themselves. The static build also publishes the ICO and touch icon at the site root.
 */
remove_action( 'wp_head', 'wp_site_icon', 99 );
add_action( 'wp_head', function () {
	$icon_url = static function ( $file ) {
		$path = 'assets/icons/' . $file;
		return add_query_arg( 'ver', filemtime( get_theme_file_path( $path ) ), get_theme_file_uri( $path ) );
	};
	printf( '<link rel="icon" href="%s" sizes="16x16 32x32 48x48" type="image/x-icon">' . "\n", esc_url( $icon_url( 'favicon.ico' ) ) );
	printf( '<link rel="icon" href="%s" sizes="16x16" type="image/png">' . "\n", esc_url( $icon_url( 'favicon-16x16.png' ) ) );
	printf( '<link rel="icon" href="%s" sizes="32x32" type="image/png">' . "\n", esc_url( $icon_url( 'favicon-32x32.png' ) ) );
	printf( '<link rel="icon" href="%s" sizes="any" type="image/svg+xml">' . "\n", esc_url( $icon_url( 'favicon.svg' ) ) );
	printf( '<link rel="apple-touch-icon" href="%s" sizes="180x180">' . "\n", esc_url( $icon_url( 'apple-touch-icon.png' ) ) );
}, 1 );

/**
 * Mark the document as scripted before first paint, so CSS can lay out
 * JS-enhanced parts (hero tabs) in their final state and avoid layout shift.
 */
add_action( 'wp_head', function () {
	echo "<script>document.documentElement.classList.add('js');</script>\n";
	if ( studio_is_product_page() ) {
		// Pick the download label and install command before the first layout.
		wp_print_inline_script_tag( file_get_contents( get_theme_file_path( 'assets/product/platform.js' ) ) );
	}
}, 0 );

add_action( 'wp_head', function () {
	if ( ! studio_is_product_page() && ! is_page( 'cloud' ) ) {
		return;
	}
	$fonts = is_page( 'cloud' )
		? array( 'fonts/instrument-sans/instrument-sans-400-600-latin.woff2' )
		: array( 'fonts/inter/inter-400-700-latin.woff2' );
	if ( is_page( array( 'developers', 'cli' ) ) ) {
		$fonts[] = 'product/fonts/GeistPixelVF.woff2';
	}
	if ( is_page( array( 'developers', 'cli', 'agents' ) ) ) {
		$fonts[] = 'fonts/geist-mono/geist-mono-400-500-latin.woff2';
	}
	foreach ( $fonts as $font ) {
		printf( '<link rel="preload" as="font" type="font/woff2" crossorigin href="%s">' . "\n", esc_url( get_theme_file_uri( 'assets/' . $font ) ) );
	}
	if ( is_front_page() ) {
		printf( '<link rel="preload" as="image" fetchpriority="high" href="%s">' . "\n", esc_url( get_theme_file_uri( 'assets/product/img/lente-a.jpg' ) ) );
	}
}, 1 );

/**
 * Whether the request is a docs page (the `docs` post type of the Studio Docs plugin, or its archive,
 * which shows the docs home).
 */
function studio_is_docs() {
	return is_singular( 'docs' ) || is_post_type_archive( 'docs' );
}

/**
 * The docs page a request shows, when it is one: the queried page, or the home on /docs/.
 */
function studio_docs_post() {
	if ( is_singular( 'docs' ) ) {
		return get_post();
	}
	if ( is_post_type_archive( 'docs' ) && class_exists( 'WP_Docs\\Permalinks' ) ) {
		$id = WP_Docs\Permalinks::post_for_path( '' );
		return $id ? get_post( $id ) : null;
	}
	return null;
}

/**
 * The site has no blog yet: empty author, category, tag and date archives are
 * real 404s (not empty 200 pages that leak the admin login), and feed links are
 * left out of the head. Both switch off on their own once posts exist.
 */
add_action( 'template_redirect', function () {
	global $wp_query;
	if ( ( is_author() || is_category() || is_tag() || is_date() ) && ! have_posts() ) {
		$wp_query->set_404();
		status_header( 404 );
		nocache_headers();
	}
} );
add_action( 'pre_get_posts', function ( $q ) {
	if ( ! is_admin() && $q->is_main_query() && $q->is_search() ) {
		$q->set( 'posts_per_page', 20 );
	}
} );
add_action( 'wp', function () {
	if ( 0 === (int) wp_count_posts( 'post' )->publish ) {
		remove_action( 'wp_head', 'feed_links', 2 );
		remove_action( 'wp_head', 'feed_links_extra', 3 );
	}
} );

/**
 * The site uses no emoji images; skip the detection script and its styles.
 */
remove_action( 'wp_head', 'print_emoji_detection_script', 7 );
remove_action( 'wp_print_styles', 'print_emoji_styles' );
remove_action( 'wp_enqueue_scripts', 'wp_enqueue_emoji_styles' );
remove_filter( 'the_content_feed', 'wp_staticize_emoji' );
remove_filter( 'wp_mail', 'wp_staticize_emoji_for_email' );
add_filter( 'emoji_svg_url', '__return_false' );

/**
 * The published site is static, so XML-RPC isn't there to discover.
 */
remove_action( 'wp_head', 'rsd_link' );

/**
 * SEO basics: meta description, Open Graph, Twitter card and JSON-LD.
 * Each page's description is its excerpt (Page settings > Excerpt in the editor).
 * Steps aside entirely when a dedicated SEO plugin handles the head.
 */
add_action( 'init', function () {
	add_post_type_support( 'page', 'excerpt' );
} );

function studio_seo_plugin_active() {
	if ( defined( 'WPSEO_VERSION' ) || defined( 'RANK_MATH_VERSION' ) || defined( 'AIOSEO_VERSION' ) || defined( 'SEOPRESS_VERSION' ) ) {
		return true;
	}
	return class_exists( 'Jetpack' ) && method_exists( 'Jetpack', 'is_module_active' ) && Jetpack::is_module_active( 'seo-tools' );
}

/*
 * The site is published as static files with relative links, so it works on any host. Search
 * engines and link previews need absolute URLs, so those always use the production address.
 */
const STUDIO_PUBLIC_ORIGIN = 'https://wordpress.studio';

// Shortlinks with ?p= IDs resolve to the homepage on the static site.
remove_action( 'wp_head', 'wp_shortlink_wp_head' );
remove_action( 'template_redirect', 'wp_shortlink_header', 11 );

function studio_public_url( $url ) {
	return STUDIO_PUBLIC_ORIGIN . wp_make_link_relative( $url );
}

add_action( 'wp_head', static function () {
	echo '<meta name="is-agentic-site-type" content="content">' . "\n";
	if ( is_front_page() ) {
		echo '<link rel="describedby" type="text/plain" href="/llms.txt">' . "\n";
		echo '<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt">' . "\n";
	}
} );

add_filter( 'wp_sitemaps_index_entry', 'studio_public_sitemap_entry' );
add_filter( 'wp_sitemaps_posts_entry', 'studio_public_sitemap_post_entry', 10, 3 );
function studio_public_sitemap_entry( $entry ) {
	$entry['loc'] = studio_public_url( $entry['loc'] );
	return $entry;
}

function studio_public_sitemap_post_entry( $entry, $post, $post_type ) {
	if ( 'docs' === $post_type && function_exists( 'wp_docs_get_page_meta' ) ) {
		$updated = wp_docs_get_page_meta( $post )['updated'] ?? '';
		if ( '' === $updated ) {
			unset( $entry['lastmod'] );
		} else {
			$entry['lastmod'] = $updated;
		}
	}

	return studio_public_sitemap_entry( $entry );
}

function studio_seo_description() {
	$doc = studio_docs_post();
	if ( $doc ) {
		$excerpt = $doc->post_excerpt;
		return '' !== $excerpt ? wp_strip_all_tags( $excerpt ) : 'How to use WordPress Studio: local sites, Studio Code, the CLI, syncing and previews.';
	}
	if ( is_singular() && has_excerpt() ) {
		return wp_strip_all_tags( get_the_excerpt() );
	}
	return get_bloginfo( 'description' );
}

add_filter( 'jetpack_enable_open_graph', function ( $enabled ) {
	return studio_seo_plugin_active() ? $enabled : false;
} );

add_action( 'wp_head', function () {
	if ( studio_seo_plugin_active() ) {
		return;
	}
	remove_action( 'wp_head', 'rel_canonical' );

	$title       = wp_get_document_title();
	$description = studio_seo_description();
	$doc         = studio_docs_post();
	$url         = is_singular() ? studio_public_url( get_permalink() ) : ( is_front_page() ? studio_public_url( home_url( '/' ) ) : '' );
	if ( $doc ) {
		$url = studio_public_url( get_permalink( $doc ) );
	}
	$share_image = is_page( 'cloud' ) ? 'assets/images/cloud-share.png' : 'assets/images/share.png';
	$image       = array( studio_public_url( get_theme_file_uri( $share_image ) ), 1200, 630 );
	$image_alt   = is_page( 'cloud' ) ? 'WordPress Studio: the app window with a site list, a Studio Code chat and a live site preview.' : 'WordPress Studio with an AI chat and a live WordPress site preview.';
	if ( is_singular() && has_post_thumbnail() ) {
		$thumb = wp_get_attachment_image_src( get_post_thumbnail_id(), 'large' );
		if ( $thumb ) {
			$image     = array( studio_public_url( $thumb[0] ), $thumb[1], $thumb[2] );
			$image_alt = get_post_meta( get_post_thumbnail_id(), '_wp_attachment_image_alt', true );
		}
	}

	if ( $url ) {
		printf( "<link rel=\"canonical\" href=\"%s\" />\n", esc_url( $url ) );
	}
	// The static export only follows local links, so this is what gets the share image published.
	printf( "<link rel=\"image_src\" href=\"%s\" />\n", esc_url( wp_make_link_relative( $image[0] ) ) );

	$tags = array(
		array( 'name', 'description', $description ),
		array( 'property', 'og:type', $doc ? 'article' : 'website' ),
		array( 'property', 'og:site_name', $doc ? 'WordPress Studio Docs' : get_bloginfo( 'name' ) ),
		array( 'property', 'og:locale', get_locale() ),
		array( 'property', 'og:title', $title ),
		array( 'property', 'og:description', $description ),
		array( 'property', 'og:url', $url ),
		array( 'property', 'og:image', $image[0] ),
		array( 'property', 'og:image:width', $image[1] ),
		array( 'property', 'og:image:height', $image[2] ),
		array( 'property', 'og:image:alt', $image_alt ),
		array( 'name', 'twitter:card', 'summary_large_image' ),
		array( 'name', 'twitter:title', $title ),
		array( 'name', 'twitter:description', $description ),
		array( 'name', 'twitter:image', $image[0] ),
	);
	foreach ( $tags as $tag ) {
		if ( '' === (string) $tag[2] ) {
			continue;
		}
		printf( "<meta %s=\"%s\" content=\"%s\" />\n", $tag[0], esc_attr( $tag[1] ), esc_attr( $tag[2] ) );
	}

	// The application is the same on every page, so use the homepage excerpt and site icon,
	// rather than the current page's description or featured image.
	$home_url        = studio_public_url( home_url( '/' ) );
	$home_id         = get_option( 'page_on_front' );
	$app_description = $home_id && has_excerpt( $home_id ) ? wp_strip_all_tags( get_the_excerpt( $home_id ) ) : get_bloginfo( 'description' );
	$app_images      = array( studio_public_url( get_theme_file_uri( 'assets/icons/icon-512.png' ) ), studio_public_url( get_theme_file_uri( 'assets/images/share.png' ) ) );
	$publisher = array( '@id' => $home_url . '#organization' );
	$offers    = array( '@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'USD' );
	if ( is_page( 'pricing' ) ) {
		// These offers mirror the free prices visible on /pricing/; keep them in sync with the page.
		$offers = array(
			array( '@type' => 'Offer', 'name' => 'Studio app', 'price' => '0', 'priceCurrency' => 'USD', 'url' => $url ),
			array( '@type' => 'Offer', 'name' => 'Studio CLI', 'price' => '0', 'priceCurrency' => 'USD', 'url' => $url ),
		);
	}
	$graph     = array(
		'@context' => 'https://schema.org',
		'@graph'   => array(
			array(
				'@type'        => 'Organization',
				'@id'          => $publisher['@id'],
				'name'         => 'Automattic',
				'url'          => 'https://automattic.com/',
				'sameAs'       => array( 'https://github.com/Automattic', 'https://x.com/automattic' ),
				'contactPoint' => array(
					array(
						'@type'            => 'ContactPoint',
						'contactType'      => 'product feedback',
						'productSupported' => 'WordPress Studio',
						'url'              => studio_public_url( home_url( '/docs/feedback/' ) ),
					),
					array(
						'@type'            => 'ContactPoint',
						'contactType'      => 'customer support',
						'productSupported' => 'WordPress.com accounts and hosting',
						'url'              => 'https://wordpress.com/support/contact/',
					),
				),
			),
			array(
				'@type'               => 'SoftwareApplication',
				'@id'                 => $home_url . '#softwareapplication',
				'name'                => 'WordPress Studio',
				'alternateName'       => array( 'Studio', 'Studio by WordPress.com' ),
				'description'         => $app_description,
				'url'                 => $home_url,
				'downloadUrl'         => studio_public_url( home_url( '/download/' ) ),
				'image'               => $app_images,
				'applicationCategory' => 'DeveloperApplication',
				'operatingSystem'     => 'macOS, Windows, Linux',
				'license'             => 'https://www.gnu.org/licenses/old-licenses/gpl-2.0.html',
				'isAccessibleForFree' => true,
				'offers'              => $offers,
				'publisher'           => $publisher,
				'author'              => $publisher,
				'sameAs'              => array( 'https://github.com/Automattic/studio', 'https://www.npmjs.com/package/wp-studio' ),
			),
		),
	);

	if ( is_front_page() ) {
		$graph['@graph'][] = array(
			'@type'       => 'WebSite',
			'@id'         => $home_url . '#website',
			'name'        => get_bloginfo( 'name' ),
			'url'         => $home_url,
			'description' => $description,
			'publisher'   => $publisher,
		);
	} elseif ( $doc ) {
		// A docs page: the article, and the trail Home › Docs › (parents) › page.
		$items = array( array( '@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => studio_public_url( home_url( '/' ) ) ) );
		$home  = function_exists( 'wp_docs_get_tree' ) ? (int) wp_docs_get_tree()['home'] : 0;
		$chain = array_merge( array_reverse( get_post_ancestors( $doc->ID ) ), array( $doc->ID ) );
		if ( $home && $home !== $doc->ID ) {
			array_unshift( $chain, $home );
		}
		foreach ( $chain as $id ) {
			$items[] = array(
				'@type'    => 'ListItem',
				'position' => count( $items ) + 1,
				'name'     => html_entity_decode( get_the_title( $id ), ENT_QUOTES | ENT_HTML5, 'UTF-8' ),
				'item'     => studio_public_url( get_permalink( $id ) ),
			);
		}
		$article = array(
			'@type'       => 'TechArticle',
			'@id'         => $url . '#article',
			'headline'    => html_entity_decode( get_the_title( $doc ), ENT_QUOTES | ENT_HTML5, 'UTF-8' ),
			'description' => $description,
			'url'         => $url,
			'inLanguage'  => get_locale(),
			'isPartOf'    => array( '@type' => 'WebSite', 'name' => 'WordPress Studio Docs', 'url' => studio_public_url( home_url( '/docs/' ) ) ),
			'publisher'   => $publisher,
		);
		$updated = wp_docs_get_page_meta( $doc )['updated'] ?? '';
		if ( '' !== $updated ) {
			$article['dateModified'] = $updated;
		}
		$graph['@graph'][] = $article;
		$graph['@graph'][] = array( '@type' => 'BreadcrumbList', '@id' => $url . '#breadcrumb', 'itemListElement' => $items );
	} elseif ( is_page() ) {
		$items = array( array( '@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => studio_public_url( home_url( '/' ) ) ) );
		foreach ( array_merge( array_reverse( get_post_ancestors( get_the_ID() ) ), array( get_the_ID() ) ) as $id ) {
			$items[] = array(
				'@type'    => 'ListItem',
				'position' => count( $items ) + 1,
				'name'     => get_the_title( $id ),
				'item'     => studio_public_url( get_permalink( $id ) ),
			);
		}
		$graph['@graph'][] = array( '@type' => 'BreadcrumbList', '@id' => $url . '#breadcrumb', 'itemListElement' => $items );
	}
	echo '<script type="application/ld+json">' . wp_json_encode( $graph, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG ) . "</script>\n";
}, 1 );

// The app entry, download confirmation and Cloud plans are available by direct link.
const STUDIO_HIDDEN_PAGES = array( 'start', 'download/thanks', 'cloud' );

add_filter( 'wp_robots', function ( $robots ) {
	return is_page() && in_array( get_page_uri(), STUDIO_HIDDEN_PAGES, true ) ? array_merge( $robots, array( 'noindex' => true, 'follow' => true ) ) : $robots;
} );

add_action( 'wp_enqueue_scripts', function () {
	if ( ! is_page( 'start' ) ) {
		return;
	}
	wp_enqueue_script(
		'studio-start',
		get_parent_theme_file_uri( 'assets/js/start.js' ),
		array(),
		filemtime( get_parent_theme_file_path( 'assets/js/start.js' ) ),
		array( 'strategy' => 'defer', 'in_footer' => true )
	);
} );

add_filter( 'wp_sitemaps_posts_query_args', function ( $args, $post_type ) {
	if ( 'page' !== $post_type ) {
		return $args;
	}
	$args['has_password'] = false;
	foreach ( STUDIO_HIDDEN_PAGES as $slug ) {
		$page = get_page_by_path( $slug );
		if ( $page ) {
			$args['post__not_in'] = array_merge( $args['post__not_in'] ?? array(), array( $page->ID ) );
		}
	}
	return $args;
}, 10, 2 );

// The sitemap points to production. Give the local exporter each published page's
// permalink so it also crawls unlinked pages and the direct-link pages above.
add_filter( 'ss_additional_urls', function ( $urls ) {
	$pages = get_posts( array(
		'post_type'    => 'page',
		'post_status'  => 'publish',
		'has_password' => false,
		'numberposts'  => -1,
	) );
	foreach ( $pages as $page ) {
		$urls[] = get_permalink( $page );
	}
	return $urls;
} );

/*
 * Studio Cloud checkout: the plan buttons link to WordPress.com's Studio checkout, which signs the
 * buyer in, and send them on to the app after a purchase or back to the plans when they cancel.
 * WordPress.com only returns to wordpress.studio and app.wordpress.studio.
 */
const STUDIO_CLOUD_APP_URL = 'https://app.wordpress.studio';

add_filter( 'render_block_core/button', function ( $html ) {
	return preg_replace_callback(
		'#href="(https://wordpress\.com/checkout/studio/[a-z0-9-]+)"#',
		function ( $match ) {
			$url = add_query_arg(
				array(
					'redirect_to' => rawurlencode( STUDIO_CLOUD_APP_URL ),
					'cancel_to'   => rawurlencode( studio_public_url( home_url( '/cloud/' ) ) ),
				),
				$match[1]
			);
			return 'href="' . esc_url( $url ) . '"';
		},
		$html
	);
} );

/**
 * Block style variations: repeated treatments stay switchable in the editor.
 */
add_action( 'init', function () {
	$styles = array(
		'core/group'     => array(
			'band'        => 'Band',
			'band-head'   => 'Band heading row',
			'card'        => 'Card',
			'placeholder' => 'Placeholder',
			'prompt'      => 'Prompt panel',
			'mosaic'      => 'Block mosaic band',
		),
		'core/code'      => array(
			'command' => 'Command line',
		),
		'core/quote'     => array(
			'review-card' => 'Review card',
		),
		'core/paragraph' => array(
			'eyebrow' => 'Eyebrow pill',
			'kicker'  => 'Mono kicker',
		),
		'core/button'    => array(
			'ghost' => 'Ghost',
		),
		'core/buttons'   => array(
			'tabs' => 'Tab switch',
		),
		'core/list'      => array(
			'checks' => 'Check list',
		),
		'core/table'     => array(
			'compare'   => 'Comparison',
			'reference' => 'Command reference',
		),
	);
	foreach ( $styles as $block => $variations ) {
		foreach ( $variations as $name => $label ) {
			register_block_style( $block, array( 'name' => $name, 'label' => $label ) );
		}
	}
} );
