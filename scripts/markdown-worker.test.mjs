import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";

// Build a real pair of product and docs routes. The preview host must never
// appear in a canonical URL, even if the request includes a query string.
const site = "https://wordpress.studio";
const html = '<main><h1 class="wp-block-heading">Home</h1><p class="wp-block-paragraph">Hello</p></main>';
const missing = '<main><h1 class="wp-block-heading">Page not found</h1><p class="wp-block-paragraph"><a href="/docs/">Docs</a></p></main>';

const dist = mkdtempSync(join(import.meta.dirname, ".test-export-"));
after(() => rmSync(dist, { recursive: true, force: true }));
let config, worker;

before(async () => {
	mkdirSync(join(dist, "docs/cli"), { recursive: true });
	writeFileSync(join(dist, "docs/index.json"), JSON.stringify({
		pages: [{ url: site + "/docs/cli/", md_url: site + "/docs/cli.md" }],
	}));
	writeFileSync(join(dist, "docs/cli.md"), "# CLI\n\nFrom upstream\n");
	writeFileSync(join(dist, "docs/cli/index.html"), "<main>CLI</main>");
	writeFileSync(join(dist, "wp-sitemap-posts-page-1.xml"), `<url><loc>${site}/</loc></url>`);
	writeFileSync(join(dist, "index.html"), `<head></head>${html}`);
	writeFileSync(join(dist, "404.html"), missing);
	execFileSync(process.execPath, [join(import.meta.dirname, "finalize-site.mjs"), dist]);

	config = JSON.parse(readFileSync(join(dist, "wrangler.jsonc"), "utf8"));
	worker = (await import(pathToFileURL(join(dist, config.main)))).default;
});

async function fetchAsset(request) {
	const { pathname } = new URL(request.url);
	if (pathname === "/empty-miss") return new Response(null, { status: 404 });
	if (pathname === "/404") return new Response(missing);
	const file = pathname.endsWith("/") ? pathname + "index.html" : pathname;
	const headers = { "Content-Type": file.endsWith(".txt") ? "text/plain" : "text/html", Vary: "Accept-Encoding" };
	if (pathname === "/missing") return new Response(missing, { status: 404, headers });
	return new Response(readFileSync(join(dist, file)), { headers });
}

function fetchPage(path, accept, method = "GET") {
	const request = new Request("https://preview.example" + path, { method, headers: accept ? { accept } : {} });
	return worker.fetch(request, { [config.assets.binding]: { fetch: fetchAsset } });
}

test("routes page URLs and rewritten copies through the Worker before static assets", () => {
	assert.deepEqual(config.assets.run_worker_first.toSorted(), ["/", "/*.md", "/*.md.txt", "/docs/*/"]);
});

test("preserves HTML for browsers, wildcards and lower Markdown quality", async () => {
	for (const accept of [undefined, "*/*", "text/*", "text/html", "text/markdown;q=0", "text/html, text/markdown;q=0.5"]) {
		const response = await fetchPage("/", accept);
		assert.equal(await response.text(), readFileSync(join(dist, "index.html"), "utf8"));
		assert.equal(response.headers.get("Content-Type"), "text/html");
		assert.equal(response.headers.get("Vary"), "Accept-Encoding, Accept");
		assert.equal(response.headers.get("Cache-Control"), "no-store");
	}
});

test("serves identical Markdown and a production canonical for direct and negotiated requests", async () => {
	for (const [page, copy, body] of [
		["/", "/index.md", "# Home\n\nHello\n"],
		["/docs/cli/", "/docs/cli.md", "# CLI\n\nFrom upstream\n"],
	]) {
		for (const [path, accept] of [
			[page, "text/markdown"], [page, "text/html;q=0.2, TEXT/MARKDOWN"],
			[copy, "text/html"], [copy + ".txt", "*/*"],
		]) {
			const response = await fetchPage(path + "?source=test", accept);
			assert.equal(response.status, 200);
			assert.equal(await response.text(), body);
			assert.equal(response.headers.get("Content-Type"), "text/markdown; charset=utf-8");
			assert.equal(response.headers.get("Link"), `<${site}${page}>; rel="canonical"`);
			if (path === page) {
				assert.equal(response.headers.get("Vary"), "Accept-Encoding, Accept");
				assert.equal(response.headers.get("Cache-Control"), "no-store");
			}
		}
		const head = await fetchPage(page, "text/markdown", "HEAD");
		assert.equal(head.body, null);
		assert.equal(head.headers.get("Link"), `<${site}${page}>; rel="canonical"`);
	}
});

test("rejects writes to exported pages", async () => {
	const post = await fetchPage("/", "text/markdown", "POST");
	assert.equal(post.status, 405);
	assert.equal(post.headers.get("Allow"), "GET, HEAD");
});

test("preserves the HTML 404 and offers recovery links to Markdown clients", async () => {
	for (const path of ["/missing", "/empty-miss"]) {
		const browser = await fetchPage(path, "text/html");
		assert.equal(browser.status, 404);
		assert.equal(await browser.text(), missing);
		assert.match(browser.headers.get("Vary"), /\bAccept$/);
	}
	const agent = await fetchPage("/missing", "text/markdown");
	assert.equal(agent.status, 404);
	assert.equal(agent.headers.get("Vary"), "Accept");
	assert.equal(agent.headers.get("Link"), null);
	const message = await agent.text();
	for (const path of ["/docs/", "/llms.txt", "/wp-sitemap.xml"]) assert.ok(message.includes(site + path));
});
