<div class="card-media home-art">
<div class="shot checkpoint-sheet">
<h3><svg class="s16" aria-hidden="true"><use href="#ai-flag"></use></svg>Checkpoints</h3>
<label class="checkpoint-auto">
	<span>Save checkpoints automatically<small>Before chat messages, pulls, and imports.</small></span>
	<input type="checkbox" role="switch" checked>
</label>
<div class="demo-history" role="group" aria-label="Saved checkpoints">
<?php
$examples = array(
	array( 'earlier', 'New cover layout', 'Today, 2:14 PM' ),
	array( 'single', 'Original cover', 'Today, 1:57 PM' ),
);
foreach ( $examples as [ $version, $title, $date ] ) :
	?>
	<div class="demo-checkpoint">
		<div><?php echo esc_html( $title ); ?><small><?php echo esc_html( $date ); ?></small></div>
		<div class="checkpoint-actions">
			<button type="button" aria-haspopup="dialog" data-version="<?php echo esc_attr( $version ); ?>" aria-label="Restore example: <?php echo esc_attr( $title ); ?>">Restore</button>
			<button type="button" class="demo-remove" aria-label="Delete example: <?php echo esc_attr( $title ); ?>"><svg class="s16"><use href="#ai-trash"></use></svg></button>
		</div>
	</div>
<?php endforeach; ?>
</div>
<div class="demo-removed" hidden><span role="status">Sample checkpoint removed.</span><button type="button">Undo</button></div>
</div>
<dialog class="demo-dialog" aria-labelledby="checkpoint-title">
	<form method="dialog">
		<h3 id="checkpoint-title">Restore this checkpoint?</h3>
		<button aria-label="Close" type="submit">×</button>
	</form>
	<div class="lt demo-sample">
		<div class="lt-hero">
			<div class="lt-photo lt-a"></div>
			<div class="lt-photo lt-b"></div>
			<div class="lt-list"><p class="lt-title">Lente Magazine</p><p class="lt-issue-line">Issue 2</p></div>
		</div>
	</div>
	<p role="status"></p>
	<button type="button" class="btn-lg solid">Restore example</button>
</dialog>
</div>
