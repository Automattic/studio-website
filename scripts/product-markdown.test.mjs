import assert from "node:assert/strict";
import { test } from "node:test";
import { productMarkdown } from "./product-markdown.mjs";

const canonical = "https://wordpress.studio/download/";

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
