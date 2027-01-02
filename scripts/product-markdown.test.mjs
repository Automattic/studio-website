import assert from "node:assert/strict";
import { test } from "node:test";
import { productMarkdown } from "./product-markdown.mjs";

const canonical = "https://wordpress.studio/download/";

test("uses the post title from the default WordPress page template", () => {
	const text = productMarkdown(`<main>
		<div class="wp-block-group"><h1 class="wp-block-post-title">About WordPress Studio</h1></div>
		<div class="wp-block-post-content"><p class="wp-block-paragraph">Free and open source.</p></div>
	</main>`, "https://wordpress.studio/about/");
	assert.equal(text, "# About WordPress Studio\n\nFree and open source.\n");
});

test("separates provider and resource names from their descriptions", () => {
	const text = productMarkdown(`<main>
		<h1 class="wp-block-heading">Developers</h1>
		<ul class="wp-block-list rows">
			<li><a href="/docs/providers/"><span class="label">OpenAI</span><span class="meta">Sign in with ChatGPT · API key</span></a></li>
		</ul>
		<ul class="wp-block-list rows plain">
			<li><a href="/docs/"><span class="label">Documentation</span><span class="meta">Read the docs</span></a></li>
		</ul>
	</main>`, "https://wordpress.studio/developers/");
	assert.ok(text.includes("[OpenAI · Sign in with ChatGPT · API key](https://wordpress.studio/docs/providers/)"));
	assert.ok(text.includes("[Documentation · Read the docs](https://wordpress.studio/docs/)"));
});

test("includes the release date or fallback label and the changelog link", () => {
	for (const [label, expected] of [
		['<time datetime="2026-12-18">Updated December 18, 2026</time>', "Updated December 18, 2026"],
		["<span>Latest release</span>", "Latest release"],
	]) {
		const text = productMarkdown(`<main>
			<h1 class="wp-block-heading">Download</h1>
			<div class="meta-row"><div class="release">
				${label}
				<span class="divider"></span>
				<a href="/docs/changelog/">What’s new <svg></svg></a>
			</div></div>
		</main>`, canonical);
		assert.equal(text, `# Download\n\n${expected} · [What’s new](https://wordpress.studio/docs/changelog/)\n`);
	}
});

test("exports the page copy, links, and FAQs without navigation or demo text", () => {
	const text = productMarkdown(`
		<header><p class="wp-block-paragraph">Menu</p></header>
		<main>
			<h1 class="wp-block-heading">Download<br><em>For your computer</em></h1>
			<section class="feature"><p>Sample agent reply</p></section>
			<details class="wp-block-details"><summary>Where do I start?</summary>
			<p class="wp-block-paragraph"><a href="/docs/"><img src="icon.png">Read the docs</a>.</p></details>
			<blockquote class="wp-block-quote"><p class="wp-block-paragraph">A review</p><cite>Reviewer</cite></blockquote>
		</main>`, canonical);
	assert.ok(text.startsWith("# Download\n\n_For your computer_"));
	assert.match(text, /### Where do I start\?/);
	assert.ok(text.includes("[Read the docs](https://wordpress.studio/docs/)"));
	assert.doesNotMatch(text, /Menu|Sample agent reply|icon\.png/);
	assert.equal(text.match(/A review/g).length, 1);
	assert.ok(text.includes("Reviewer"));
});

test("preserves both installer links and the command reference", () => {
	const text = productMarkdown(`<main>
		<h1 class="wp-block-heading">Download</h1>
		<article class="platform"><h2>Linux</h2>
			<a href="/x64">Linux x64</a><a href="/arm64">Linux ARM</a><p class="req">64-bit</p>
		</article>
		<figure class="wp-block-table"><table><tr><td><code>studio list</code></td><td>List sites</td></tr></table></figure>
	</main>`, canonical);
	assert.ok(text.includes("## Linux\n\n64-bit"));
	assert.ok(text.includes("[Linux x64](https://wordpress.studio/x64)"));
	assert.ok(text.includes("[Linux ARM](https://wordpress.studio/arm64)"));
	assert.ok(text.includes("- `studio list` — List sites"));
});

test("fails the build on a missing or empty page", () => {
	assert.throws(() => productMarkdown("<main></main>", canonical), /Missing page heading/);
	assert.throws(() => productMarkdown('<main><h1 class="wp-block-heading">Only title</h1></main>', canonical), /Incomplete Markdown/);
});
