<?php
/**
 * Render a registered product preview or control. These components contain the
 * interactive UI. Surrounding headings, descriptions and FAQs are page blocks.
 *
 * @var array    $attributes Block attributes.
 * @var WP_Block $block      Current block.
 */
$component = $attributes['component'];
if ( in_array( $component, $block->block_type->attributes['component']['enum'], true ) ) {
	$view = __DIR__ . '/views/' . $component . '.php';
	if ( defined( 'REST_REQUEST' ) && REST_REQUEST ) {
		// The editor iframe has no theme header to supply the shared SVG symbols.
		ob_start();
		require $view;
		echo str_replace( '<use href="#', '<use href="' . esc_url( get_theme_file_uri( 'assets/product/symbols.svg' ) ) . '#', ob_get_clean() );
	} else {
		require $view;
	}
}
