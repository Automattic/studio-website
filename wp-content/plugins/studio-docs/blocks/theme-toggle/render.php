<?php
/**
 * The theme button: switches the root element's `data-theme` between light and dark and stores the
 * choice (view.js). It shows the icon of the scheme it switches to; the label is set to match.
 *
 * @package WP_Docs
 */

use function WP_Docs\Render\icon;

defined( 'WPINC' ) || die();

$wp_docs_to_dark  = __( 'Switch to dark theme', 'studio-docs' );
$wp_docs_to_light = __( 'Switch to light theme', 'studio-docs' );
$wp_docs_is_dark  = 'dark' === WP_Docs\Assets\default_scheme();
?>
<button <?php echo get_block_wrapper_attributes( array( 'class' => 'studio-docs-icon-button' ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?> type="button" aria-label="<?php echo esc_attr( $wp_docs_is_dark ? $wp_docs_to_light : $wp_docs_to_dark ); ?>" data-label-dark="<?php echo esc_attr( $wp_docs_to_dark ); ?>" data-label-light="<?php echo esc_attr( $wp_docs_to_light ); ?>" data-docs-theme-toggle><?php echo icon( 'moon', 18, 'studio-docs-theme-toggle__moon' ) . icon( 'sun', 18, 'studio-docs-theme-toggle__sun' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
