<div class="card-media home-art" id="publish-just-the-theme">
<div class="shot demo-transfer">
<h3 id="publish-heading"><svg class="s16" aria-hidden="true"><use href="#ai-sliders"></use></svg>What to publish<small>lente.example</small></h3>
<div class="publish-list" role="group" aria-labelledby="publish-heading">
	<?php foreach ( array( 'Database', 'Plugins', 'Themes', 'Uploads' ) as $option ) : ?>
		<label>
			<input type="checkbox" value="<?php echo esc_attr( strtolower( $option ) ); ?>" <?php checked( 'Themes', $option ); ?>>
			<svg class="s14" aria-hidden="true"><use href="#ai-check"></use></svg>
			<span>
				<?php echo esc_html( $option ); ?>
				<?php if ( 'Database' === $option ) : ?>
					<small>Posts, pages, and settings</small>
				<?php endif; ?>
			</span>
		</label>
	<?php endforeach; ?>
	<output>Keeps live posts, comments, and orders.</output>
</div>
</div>
</div>
