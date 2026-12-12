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
<div class="design-bar">
	<h3><svg class="s16" aria-hidden="true"><use href="#ai-ds"></use></svg>Design System</h3>
	<button type="button" aria-controls="design-example" hidden>
		<span><svg class="s16" aria-hidden="true"><use href="#ai-file"></use></svg>DESIGN.md</span>
		<span hidden><svg class="s16" aria-hidden="true"><use href="#ai-back"></use></svg>Preview</span>
	</button>
</div>
<div id="design-example" aria-live="polite">
<div class="design-board">
	<p class="design-name">Lente Magazine</p>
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
<pre class="design-file" hidden aria-label="Sample DESIGN.md">---
<span>name:</span> Lente Magazine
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
</div>
