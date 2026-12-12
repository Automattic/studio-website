<div class="home-art">
<div class="shot home-sheet">
<h3><svg class="s16" aria-hidden="true"><use href="#ai-flag"></use></svg>Checkpoints</h3>
<strong>Saved checkpoints</strong>
<p>Restoring rolls back changes since the checkpoint. WordPress Studio saves your current site first.</p>
<div class="demo-history">
<?php
$examples = array(
	array( 'earlier', 'Put the issue number above the title.', 'Dec 12, 2026, 2:14 PM' ),
	array( 'single', 'Before the redesign', 'Dec 12, 2026, 1:57 PM' ),
	array( 'draft', 'First draft', 'Dec 11, 2026, 4:20 PM' ),
);
foreach ( $examples as [ $version, $title, $date ] ) :
	?>
	<div class="demo-checkpoint">
		<div><?php echo esc_html( $title ); ?><small><?php echo esc_html( $date ); ?></small></div>
		<div class="checkpoint-actions">
			<button type="button" data-version="<?php echo esc_attr( $version ); ?>" aria-label="Restore example: <?php echo esc_attr( $title ); ?>">Restore</button>
			<button type="button" class="demo-remove" aria-label="Delete example: <?php echo esc_attr( $title ); ?>"><svg class="s16"><use href="#ai-trash"></use></svg></button>
		</div>
	</div>
<?php endforeach; ?>
</div>
<div class="demo-removed" hidden><span role="status">Sample checkpoint removed.</span><button type="button">Undo</button></div>
</div>
</div>
