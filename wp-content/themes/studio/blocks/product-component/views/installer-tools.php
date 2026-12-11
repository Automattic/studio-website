<div class="meta-row">
<div class="install-line">
<div aria-label="Install for" class="toggle" role="group">
<button aria-pressed="true" data-install="agents" type="button">For agents</button>
<span class="divider"></span>
<button aria-pressed="false" data-install="you" type="button">For you</button>
</div>
<button aria-label="Copy a setup prompt for your agent" class="pill has-stack" data-copy-prompt="setup" data-install-pill="agents" type="button">
<span class="stack" data-stack=""></span>
<span>Copy prompt</span>
<svg aria-hidden="true" class="icon"><use href="#i-copy"></use></svg>
</button>
<button aria-label="Copy install command" class="pill mono" data-copy="curl -fsSL https://wordpress.studio/install.sh | bash" data-install-pill="you" hidden="" type="button">
<span><span class="muted">$ </span><span data-install-cmd="">curl -fsSL https://wordpress.studio/install.sh | bash</span></span>
<svg aria-hidden="true" class="icon"><use href="#i-copy"></use></svg>
</button>
</div>
<div class="release">
<?php
$release_file = ABSPATH . 'build/docs/release-date.txt';
$release_date = is_readable( $release_file ) ? trim( file_get_contents( $release_file ) ) : '';
?>
<?php if ( $release_date && strtotime( $release_date ) ) : ?>
<time datetime="<?php echo esc_attr( $release_date ); ?>">Updated <?php echo esc_html( wp_date( 'F j, Y', strtotime( $release_date ), new DateTimeZone( 'UTC' ) ) ); ?></time>
<?php else : ?>
<span>Latest release</span>
<?php endif; ?>
<span class="divider"></span>
<a class="arrow-link" href="/docs/changelog/">What’s new <svg aria-hidden="true" class="icon"><use href="#i-arrow"></use></svg></a>
</div>
</div>
