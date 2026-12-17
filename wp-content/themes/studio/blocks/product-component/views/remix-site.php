<div class="ctas remix-actions" data-remix-site data-api="<?php echo esc_attr( STUDIO_REMIX_API ); ?>">
<a class="btn-lg solid" data-remix-open href="/remix/">Remix in WordPress Studio</a>
<button aria-label="Copy a prompt for your agent to remix this site" class="btn-lg outline" data-copy-prompt="remix" data-remix-copy hidden type="button">
<?php require __DIR__ . '/../partials/agent-icons.php'; ?>
<span>Copy prompt</span>
<svg aria-hidden="true" class="icon"><use href="#i-copy"></use></svg>
</button>
<a class="btn-lg outline remix-download" data-remix-download href="/download/">Download WordPress Studio</a>
</div>
<p class="remix-status" role="status"></p>
