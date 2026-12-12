<section class="home-demo" aria-label="Interactive example">
<div class="view-switch" role="tablist" aria-label="Lente Magazine demo">
<button type="button" role="tab" id="demo-build" data-step="build" aria-controls="demo-panel" aria-selected="false" tabindex="-1">Build<span class="wide-label"> locally</span></button>
<button type="button" role="tab" id="demo-edit" data-step="edit" aria-controls="demo-panel" aria-selected="true">Point and edit</button>
<button type="button" role="tab" id="demo-share" data-step="share" aria-controls="demo-panel" aria-selected="false" tabindex="-1">Share<span class="wide-label"> a preview</span></button>
</div>
<a class="demo-guide" href="/docs/studio-code/#annotate"><span>How to annotate</span> <svg class="icon" aria-hidden="true"><use href="#i-external"></use></svg></a>
<div class="demo-frame">
<div class="app" id="demo-panel" data-step="edit" role="tabpanel" aria-labelledby="demo-edit" tabindex="0">
<div class="app-chat">
<div class="app-band app-chat-band">
<span class="app-site"><svg class="s16"><use href="#ai-globe"></use></svg><span data-s="name">Lente Magazine</span><svg class="s14 mute"><use href="#ai-chev-down"></use></svg></span>
</div>
<div class="app-thread" aria-live="polite">
<div class="app-user noted">
<span class="app-ref"><svg aria-hidden="true"><use href="#ai-note"></use></svg>1 annotation</span>
<p>Put the issue number above the title.</p>
</div>
<div class="app-turn">
<div class="app-worked"><span>Worked for 12s</span><svg class="s13"><use href="#ai-chev-right"></use></svg></div>
<div class="app-reply">
<p class="app-agent">I moved Issue 2 above the title.</p>
<div class="app-actions"><svg class="s18"><use href="#ai-copy"></use></svg><svg class="s18"><use href="#ai-undo"></use></svg><svg class="s18"><use href="#ai-branch"></use></svg></div>
</div>
</div>
</div>
<div class="app-composer-wrap" aria-hidden="true">
<div class="app-composer">
<div class="app-placeholder">Work with Lente Magazine</div>
<div class="app-composer-row">
<span class="app-btn sm"><svg class="s16 plus"><use href="#ai-plus"></use></svg></span>
<span class="app-composer-end">
<span class="app-model"><span>Fast</span><svg class="s14 mute"><use href="#ai-chev-down"></use></svg></span>
<span class="app-send"><svg aria-hidden="true" class="s18"><use href="#ai-send"></use></svg></span>
</span>
</div>
</div>
</div>
</div>
<div class="app-preview">
<div class="app-band app-tabs">
<span class="app-tabs-start">
<span class="app-tab" aria-selected="true"><svg class="s16"><use href="#ai-globe"></use></svg><span>Home · Lente Magazine</span></span>
<span class="app-btn sm"><svg class="s16 plus"><use href="#ai-plus"></use></svg></span>
</span>
<span class="app-tabs-end">
<button class="app-publish" type="button" aria-label="Show preview sharing example">Publish</button>
<span class="app-pair"><span class="app-btn"><svg class="s16"><use href="#ai-expand"></use></svg></span><span class="app-btn"><svg class="s16"><use href="#ai-panel-split"></use></svg></span></span>
</span>
</div>
<div class="app-band app-address">
<span class="app-address-start">
<svg class="s18"><use href="#ai-back"></use></svg>
<svg class="s18"><use href="#ai-forward"></use></svg>
<svg class="s18"><use href="#ai-reload"></use></svg>
<span class="app-url">localhost:8881</span>
</span>
<span class="app-tabs-end">
<span class="app-btn sm"><svg aria-hidden="true" class="s16"><use href="#ai-annotate"></use></svg></span>
<span class="app-btn sm"><svg class="s16"><use href="#ai-more"></use></svg></span>
</span>
</div>
<div class="demo-cover">
<?php foreach ( array( 'a', 'b' ) as $photo ) : ?>
	<?php $base = get_theme_file_uri( 'assets/product/img/lente-' . $photo ); ?>
	<img alt="" width="960" height="960" fetchpriority="high" src="<?php echo esc_url( $base . '960.webp' ); ?>" srcset="<?php echo esc_url( $base . '480.webp' ); ?> 480w, <?php echo esc_url( $base . '960.webp' ); ?> 960w" sizes="(max-width: 720px) 46vw, 32vw">
<?php endforeach; ?>
<div class="demo-masthead"><span>Issue 2</span>Lente Magazine</div>
</div>
<div class="demo-share">
<b><svg class="s16"><use href="#ai-globe"></use></svg> Lente Magazine</b>
<p>Anyone with the link can view this temporary copy.</p>
<button type="button" class="demo-open">Open sample preview ↗</button>
</div>
</div>
</div>
</div>
<dialog class="demo-dialog" aria-labelledby="demo-title">
<form method="dialog"><h3 id="demo-title">Lente Magazine</h3><button aria-label="Close" type="submit">×</button></form>
<div class="demo-sample"></div>
<p></p>
<button type="button" class="btn-lg solid" hidden>Restore example</button>
</dialog>
</section>
