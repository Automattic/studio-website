<div class="card-media"><div aria-hidden="true" class="term-card">
<div class="tc-ask"><span>&gt;</span> Build the theme, the pages and a submissions plugin.</div>
<div class="tc-call"><i>●</i> <b>Write</b> themes/lente-magazine/theme.json</div>
<div class="tc-call"><i>●</i> <b>Write</b> themes/lente-magazine/templates/front-page.html</div>
<div class="tc-call"><i>●</i> <b>wp_cli</b> post create --post_type=page --post_title=Issues</div>
<div class="tc-call"><i>●</i> <b>wp_cli</b> post create --post_type=page --post_title=Contributors</div>
<div class="tc-call"><i>●</i> <b>Write</b> plugins/lente-submissions/lente-submissions.php</div>
<div class="tc-call"><i>●</i> <b>wp_cli</b> plugin activate lente-submissions</div>
<div class="tc-res">⎿ Plugin activated</div>
<div class="tc-call"><i>●</i> <b>validate_blocks</b> front-page.html</div>
<div class="tc-res">⎿ No issues found</div>
<div class="tc-call"><i>●</i> <b>take_screenshot</b> Home</div>
<div class="tc-say">The theme, 2 pages and the submissions plugin are in place.</div>
</div></div>
