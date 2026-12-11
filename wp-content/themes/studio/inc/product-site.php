<?php
/**
 * The public marketing pages use the product design. Docs and the unlisted
 * Cloud plans retain their own layouts and assets.
 *
 * @package studio
 */

function studio_is_product_page() {
	return ! is_page( 'cloud' ) && ( is_page() || is_front_page() || is_404() || is_search() );
}

// Cloud's existing Page has the former shared template assigned. Let WordPress use page-cloud.html.
add_filter( 'page_template_hierarchy', function ( $templates ) {
	if ( is_page( 'cloud' ) && 'page-no-title' === ( $templates[0] ?? '' ) ) {
		array_shift( $templates );
	}
	return $templates;
} );

function studio_installer_paths() {
	return array(
		'mac-silicon'     => 'mac-silicon/latest',
		'mac-intel'       => 'mac-intel/latest',
		'windows-x64'     => 'windows-x64/latest',
		'windows-arm64'   => 'windows-arm64/latest',
		'linux-x64'       => 'linux-x64/latest/update',
		'linux-arm64'     => 'linux-arm64/latest/update',
	);
}

function studio_installer_url( $build ) {
	return 'https://appscdn.wordpress.com/downloads/wordpress-com-studio/' . studio_installer_paths()[ $build ] . '?utm_source=wordpress.studio';
}

add_action( 'init', function () {
	register_block_type( get_theme_file_path( 'blocks/product-component' ) );
} );

add_action( 'wp_enqueue_scripts', function () {
	if ( ! studio_is_product_page() ) {
		if ( is_singular( 'docs' ) && get_post_field( 'post_name', get_queried_object_id() ) === 'open-in-wordpress-studio-button' ) {
			wp_enqueue_script( 'studio-script' );
		}
		return;
	}

	$dir = 'assets/product/';
	// Keep the product layout's block rules and load the presets from Global Styles.
	wp_dequeue_style( 'global-styles' );
	wp_enqueue_style( 'studio-product', get_theme_file_uri( $dir . 'site.css' ), array(), filemtime( get_theme_file_path( $dir . 'site.css' ) ) );
	wp_add_inline_style( 'studio-product', wp_get_global_stylesheet( array( 'variables', 'presets' ) ) );
	foreach ( array( 'downloads', 'site' ) as $script ) {
		$file = $dir . $script . '.js';
		wp_enqueue_script( 'studio-product-' . $script, get_theme_file_uri( $file ), array(), filemtime( get_theme_file_path( $file ) ), array( 'strategy' => 'defer', 'in_footer' => true ) );
	}
	$builds = array_keys( studio_installer_paths() );
	wp_add_inline_script( 'studio-product-downloads', 'const studioInstallers = ' . wp_json_encode( array_combine( $builds, array_map( 'studio_installer_url', $builds ) ), JSON_UNESCAPED_SLASHES ) . ';', 'before' );
}, 20 );

// Let the page editor render the same component layouts, type and artwork as the site.
add_filter( 'block_editor_settings_all', function ( $settings, $context ) {
	if ( empty( $context->post ) || 'page' !== $context->post->post_type || 'cloud' === $context->post->post_name ) {
		return $settings;
	}
	$file = 'assets/product/site.css';
	$css  = file_get_contents( get_theme_file_path( $file ) );
	if ( in_array( $context->post->post_name, array( 'developers', 'cli' ), true ) ) {
		$css = str_replace( 'body.mono', 'body', $css );
	}
	$css .= ' .wp-block[data-type="core/group"], .wp-block[data-type="studio/product-component"] { font-family: var(--font-sans); }';
	$settings['styles'][] = array(
		'css'     => str_replace( 'body.studio-product', 'body', $css ),
		'baseURL' => get_theme_file_uri( $file ),
	);
	return $settings;
}, 10, 2 );

add_filter( 'body_class', function ( $classes ) {
	if ( studio_is_product_page() ) {
		$classes[] = 'studio-product';
		if ( is_page( array( 'developers', 'cli' ) ) ) {
			$classes[] = 'mono';
		}
	}
	return $classes;
} );

add_action( 'wp_body_open', function () {
	if ( studio_is_product_page() ) {
		readfile( get_theme_file_path( 'assets/product/symbols.svg' ) );
	}
} );

add_action( 'wp_footer', function () {
	if ( studio_is_product_page() ) {
		echo '<div class="sr-only" role="status" aria-live="polite" id="status"></div>';
	}
} );

add_filter( 'document_title_parts', function ( $parts ) {
	if ( is_page() && str_contains( $parts['title'], 'WordPress Studio' ) ) {
		unset( $parts['site'] );
	}
	return $parts;
} );

// Retired marketing URLs use the same destinations locally and on the static host.
add_action( 'template_redirect', function () {
	if ( ! is_404() ) {
		return;
	}
	$path = untrailingslashit( wp_parse_url( $_SERVER['REQUEST_URI'], PHP_URL_PATH ) );
	$map  = json_decode( file_get_contents( get_theme_file_path( 'marketing-redirects.json' ) ), true );
	if ( isset( $map[ $path ] ) ) {
		wp_safe_redirect( home_url( $map[ $path ] ), 301 );
		exit;
	}
}, 1 );

// The instructions for generating a Blueprint button link directly to the tool.
// Keep the working tool beside those instructions after retiring its marketing page.
add_filter( 'the_content', function ( $content ) {
	if ( ! is_singular( 'docs' ) || get_post_field( 'post_name', get_queried_object_id() ) !== 'open-in-wordpress-studio-button' || ! in_the_loop() ) {
		return $content;
	}
	$links = new WP_HTML_Tag_Processor( $content );
	while ( $links->next_tag( 'a' ) ) {
		if ( 'https://wordpress.studio/blueprint-button/' === $links->get_attribute( 'href' ) ) {
			$links->set_attribute( 'href', '#blueprint-generator' );
			foreach ( array( 'target', 'rel', 'aria-describedby', 'data-docs-external' ) as $attribute ) {
				$links->remove_attribute( $attribute );
			}
		}
	}
	return $links->get_updated_html() . '<div id="blueprint-generator">' . render_block( array( 'blockName' => 'studio/blueprint-button', 'attrs' => array(), 'innerContent' => array() ) ) . '</div>';
}, 20 );
