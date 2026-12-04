<?php
/**
 * What a docs page loads on top of the theme and core: the docs stylesheets (tokens, layout, article
 * typography), the shared script (clipboard helpers, image zoom), the favicons, and the document
 * title in the docs' form. The block editor gets the same stylesheets while a docs page or a docs
 * template is edited.
 *
 * @package WP_Docs
 */

namespace WP_Docs\Assets;

use WP_Docs\Agents;
use WP_Docs\Render;

defined( 'WPINC' ) || die();

add_action( 'init', __NAMESPACE__ . '\\register' );
add_action( 'wp', __NAMESPACE__ . '\\setup' );
add_filter( 'block_editor_settings_all', __NAMESPACE__ . '\\editor_styles', 10, 2 );

/**
 * Register the shared assets; the block view scripts depend on the shared script.
 */
function register() {
	$version = static fn( $file ) => (string) filemtime( \WP_Docs\PLUGIN_DIR . '/assets/' . $file );

	wp_register_style( 'studio-docs-tokens', Render\asset( 'css/tokens.css' ), array(), $version( 'css/tokens.css' ) );
	wp_register_style( 'studio-docs', Render\asset( 'css/docs.css' ), array( 'studio-docs-tokens', 'wp-block-library', 'global-styles' ), $version( 'css/docs.css' ) );
	wp_register_style( 'studio-docs-prose', Render\asset( 'css/prose.css' ), array( 'studio-docs' ), $version( 'css/prose.css' ) );
	wp_register_script( 'studio-docs-medium-zoom', Render\asset( 'vendor/medium-zoom.js' ), array(), $version( 'vendor/medium-zoom.js' ), array( 'strategy' => 'defer' ) );
	wp_register_script( 'studio-docs', Render\asset( 'js/docs.js' ), array( 'studio-docs-medium-zoom' ), $version( 'js/docs.js' ), array( 'strategy' => 'defer' ) );

	// Keep dynamically inserted icons in sync with the PHP icon helper.
	$icons = array();
	foreach ( array( 'check', 'copy', 'file' ) as $name ) {
		$icons[ $name ] = Render\icon( $name );
	}
	wp_add_inline_script( 'studio-docs', 'window.studioDocsIcons = ' . wp_json_encode( $icons ) . ';', 'before' );
}

/**
 * Hook the docs page treatment once the query is known.
 */
function setup() {
	if ( ! Agents::is_docs_request() ) {
		return;
	}
	add_action( 'wp_enqueue_scripts', __NAMESPACE__ . '\\enqueue' );
	add_action( 'wp_head', __NAMESPACE__ . '\\head', 2 );
	add_filter( 'body_class', __NAMESPACE__ . '\\body_class' );
	add_filter( 'language_attributes', __NAMESPACE__ . '\\scheme_attribute' );
	add_filter( 'document_title_parts', __NAMESPACE__ . '\\title_parts' );
	add_filter( 'document_title_separator', static fn() => '-' );
	add_filter( 'document_title', static fn( $title ) => str_replace( ' &#8211; ', ' - ', $title ) );
	add_filter( 'get_site_icon_url', '__return_empty_string' );
}

/**
 * The docs stylesheets and script.
 */
function enqueue() {
	wp_enqueue_style( 'studio-docs' );
	wp_enqueue_style( 'studio-docs-prose' );
	wp_enqueue_script( 'studio-docs' );
	wp_dequeue_script( 'studio-script' ); // The theme's script drives the home page's hero; nothing of it is on a docs page.
}

/**
 * The docs stylesheets in the block editor: everywhere the docs templates can be edited (the Site
 * Editor), and in the post editor of a docs page, where the article typography applies to the content
 * root, since the template's article wrapper is not there.
 *
 * @param array                   $settings Editor settings.
 * @param \WP_Block_Editor_Context $context  Context.
 * @return array
 */
function editor_styles( $settings, $context ) {
	$is_doc = ! empty( $context->post ) && \WP_Docs\POST_TYPE === $context->post->post_type;
	$site   = 'core/edit-site' === ( $context->name ?? '' );
	if ( ! $is_doc && ! $site ) {
		return $settings;
	}
	$read  = static fn( $file ) => (string) file_get_contents( \WP_Docs\PLUGIN_DIR . '/assets/css/' . $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
	$docs  = $read( 'docs.css' );
	$prose = $read( 'prose.css' );

	// `.studio-docs` is the body class of a docs page: in the editor, the canvas root. Only the descendant
	// selectors are mapped; the body rule itself (`body.studio-docs`: Inter, the docs colors) applies to
	// the canvas of a docs page alone, so the Site Editor previews the other templates as they are.
	$body                 = preg_match( '/body\.studio-docs \{[^}]*\}/', $docs, $m ) ? $m[0] : '';
	$frame                = str_replace( $body, '', $docs ); // The body rule stays out of the mapping below.
	$settings['styles'][] = array( 'css' => str_replace( '.studio-docs ', '.editor-styles-wrapper ', $frame ) );
	$settings['styles'][] = array( 'css' => $prose );
	if ( $is_doc ) {
		$settings['styles'][] = array( 'css' => str_replace( 'body.studio-docs', '.editor-styles-wrapper', $body ) );
		$settings['styles'][] = array( 'css' => str_replace( '.studio-docs-article', '.editor-styles-wrapper', $prose ) );
	}
	return $settings;
}

/**
 * The color scheme a docs page starts in, before the visitor chooses one with the theme toggle.
 *
 * @return string `light` or `dark`.
 */
function default_scheme() {
	return 'light' === apply_filters( 'studio_docs_default_scheme', 'dark' ) ? 'light' : 'dark';
}

/**
 * The default scheme on the root element, so a page without scripts has one too.
 *
 * @param string $output The `<html>` attributes.
 * @return string
 */
function scheme_attribute( $output ) {
	return $output . ' data-theme="' . esc_attr( default_scheme() ) . '"';
}

/**
 * The visitor's stored scheme, applied before the first paint, and the font preload. The favicons come
 * from the theme, the same set on every page. `studio-theme` is the storage key of the theme toggle
 * (blocks/theme-toggle).
 */
function head() {
	echo "<script>try{var t=localStorage.getItem('studio-theme');if('light'===t||'dark'===t)document.documentElement.dataset.theme=t}catch(e){}</script>\n";
	echo '<link rel="preload" href="' . esc_url( get_theme_file_uri( 'assets/fonts/inter/inter-400-700-latin.woff2' ) ) . '" as="font" type="font/woff2" crossorigin>' . "\n";
}

/**
 * The docs body class, which the docs stylesheet is scoped to.
 *
 * @param string[] $classes Classes.
 * @return string[]
 */
function body_class( $classes ) {
	$classes[] = 'studio-docs';
	return $classes;
}

/**
 * "<Page> - WordPress Studio Docs".
 *
 * @param array $parts Title parts.
 * @return array
 */
function title_parts( $parts ) {
	$doc = Render\current_doc();
	if ( $doc ) {
		$parts['title'] = html_entity_decode( get_the_title( $doc ), ENT_QUOTES | ENT_HTML5, 'UTF-8' );
	}
	$parts['site'] = 'WordPress Studio Docs';
	unset( $parts['tagline'], $parts['page'] );
	return $parts;
}
