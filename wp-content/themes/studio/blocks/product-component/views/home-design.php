<?php
$palette = array(
	'primary'    => '#FFFFFF',
	'background' => '#0C0C0C',
	'text'       => '#8C8C8C',
	'surface'    => '#1B3B4B',
);
?>
<div class="card-media home-art" id="design-system">
<div class="shot design-sheet">
<div class="view-switch" role="tablist" aria-label="Design example">
	<button type="button" role="tab" id="design-preview-tab" aria-selected="true" aria-controls="design-preview-panel">
		<svg class="s16" aria-hidden="true"><use href="#ai-ds"></use></svg>Design System
	</button>
	<button type="button" role="tab" id="design-file-tab" aria-selected="false" aria-controls="design-file-panel" tabindex="-1">
		<svg class="s16" aria-hidden="true"><use href="#ai-file"></use></svg>DESIGN.md
	</button>
</div>
<div class="design-board" role="tabpanel" id="design-preview-panel" aria-labelledby="design-preview-tab" tabindex="0">
	<div class="design-type">
		<p class="app-ds-label">Type</p>
		<p class="design-specimen" aria-hidden="true">Aa</p>
		<p>Geist Mono</p>
	</div>
	<div class="design-color">
		<p class="app-ds-label">Color</p>
		<div class="design-swatches">
		<?php foreach ( $palette as $role => $hex ) : ?>
			<div class="<?php echo esc_attr( $role ); ?>" style="background-color: <?php echo esc_attr( $hex ); ?>">
				<span><?php echo esc_html( $hex ); ?></span>
				<span><?php echo esc_html( ucfirst( $role ) ); ?></span>
			</div>
		<?php endforeach; ?>
		</div>
	</div>
</div>
<pre class="design-file" role="tabpanel" id="design-file-panel" aria-labelledby="design-file-tab" tabindex="0" data-off inert>---
<span>typography:</span>
  <span>display:</span>
    <span>fontFamily:</span> Geist Mono
<span>colors:</span>
<?php foreach ( $palette as $role => $hex ) : ?>
  <span><?php echo esc_html( $role ); ?>:</span> "<?php echo esc_html( $hex ); ?>"<i style="background-color: <?php echo esc_attr( $hex ); ?>"></i>
<?php endforeach; ?>
---</pre>
</div>
</div>
