import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";

// Build real product and docs routes. The preview host must never
// appear in a canonical URL, even if the request includes a query string.
const site = "https://wordpress.studio";
const copyCacheControl = "public, s-maxage=82800, max-age=0, must-revalidate, stale-while-revalidate=3600";
const productHtml = (title) => `<head></head><main><h1 class="wp-block-heading">${title}</h1><p class="wp-block-paragraph">Hello</p></main>`;
const missing = `<main>
	<h1 class="wp-block-heading">Page not found</h1>
	<p class="wp-block-paragraph"><a href="/docs/">Docs</a></p>
	<div data-docs-search><button>Search documentation…</button><dialog>Popular</dialog></div>
</main>`;

const dist = mkdtempSync(join(import.meta.dirname, ".test-export-"));
after(() => rmSync(dist, { recursive: true, force: true }));
let config, worker;

before(async () => {
	mkdirSync(join(dist, "docs/cli"), { recursive: true });
	writeFileSync(join(dist, "docs/index.json"), JSON.stringify({
		pages: [
			{ url: site + "/docs/", md_url: site + "/docs/index.md" },
			{ url: site + "/docs/cli/", md_url: site + "/docs/cli.md" },
		],
	}));
	writeFileSync(join(dist, "docs/index.md"), "# Docs\n");
	writeFileSync(join(dist, "docs/index.html"), "<main>Docs</main>");
	writeFileSync(join(dist, "docs/cli.md"), "# CLI\n\nFrom upstream\n");
	writeFileSync(join(dist, "docs/cli/index.html"), "<main>CLI</main>");
	writeFileSync(join(dist, "wp-sitemap-posts-page-1.xml"), `<url><loc>${site}/</loc></url><url><loc>${site}/download/</loc></url>`);
	writeFileSync(join(dist, "index.html"), productHtml("Home"));
	mkdirSync(join(dist, "download"));
	writeFileSync(join(dist, "download/index.html"), productHtml("Download"));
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
	const headers = {
		"Content-Type": file.endsWith(".txt") ? "text/plain" : "text/html",
		// Spacefast reads assets through a private relay, including public files.
		"Cache-Control": "private, no-store",
		Vary: "Accept-Encoding",
	};
	if (pathname === "/missing") return new Response(missing, { status: 404, headers });
	return new Response(request.method === "HEAD" ? null : readFileSync(join(dist, file)), { headers });
}

function fetchPage(path, accept, method = "GET", fetch = fetchAsset) {
	const request = new Request("https://preview.example" + path, { method, headers: accept ? { accept } : {} });
	return worker.fetch(request, { [config.assets.binding]: { fetch } });
}

test("runs the Worker first only for docs pages and explicit Markdown copies", () => {
	assert.deepEqual(config.assets.run_worker_first.toSorted(), ["/*.md", "/*.md.txt", "/docs/", "/docs/*/"]);
});

test("passes product HTML through unchanged and caches its explicit Markdown copies", async () => {
	for (const [page, copy, title] of [["/", "/index.md", "Home"], ["/download/", "/download.md", "Download"]]) {
		const html = readFileSync(join(dist, page, "index.html"), "utf8");
		assert.ok(html.includes(`<link rel="alternate" type="text/markdown" href="${copy}">`));
		for (const [method, accept] of [["GET", "text/markdown"], ["GET", "text/html"], ["HEAD", "text/markdown"]]) {
			// Product HTML normally bypasses the Worker. Even on fallback, return the original asset.
			const asset = await fetchAsset(new Request(site + page, { method }));
			const response = await fetchPage(page + "?source=test", accept, method, () => asset);
			assert.equal(response, asset);
			assert.equal(response.headers.get("Content-Type"), "text/html");
			assert.equal(response.headers.get("Vary"), "Accept-Encoding");
			assert.equal(await response.text(), method === "GET" ? html : "");
		}
		for (const path of [copy, copy + ".txt"]) {
			const response = await fetchPage(path, "*/*");
			assert.equal(response.headers.get("Content-Type"), "text/markdown; charset=utf-8");
			assert.equal(response.headers.get("Link"), `<${site}${page}>; rel="canonical"`);
			assert.equal(response.headers.get("Cache-Control"), copyCacheControl);
			assert.equal(await response.text(), `# ${title}\n\nHello\n`);
		}
	}
});

test("preserves docs HTML for browsers, wildcards and lower Markdown quality", async () => {
	for (const accept of [undefined, "*/*", "text/*", "text/html", "text/markdown;q=0", "text/html, text/markdown;q=0.5"]) {
		const response = await fetchPage("/docs/", accept);
		assert.equal(await response.text(), "<main>Docs</main>");
		assert.equal(response.headers.get("Content-Type"), "text/html");
		assert.equal(response.headers.get("Vary"), "Accept-Encoding, Accept");
		assert.equal(response.headers.get("Cache-Control"), "no-store");
	}
});

test("serves identical Markdown and a production canonical for direct and negotiated requests", async () => {
	for (const [page, copy, body] of [
		["/docs/", "/docs/index.md", "# Docs\n"],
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
			} else {
				assert.equal(response.headers.get("Cache-Control"), copyCacheControl);
				assert.equal(response.headers.get("Vary"), "Accept-Encoding");
			}
		}
		const head = await fetchPage(page, "text/markdown", "HEAD");
		assert.equal(head.body, null);
		assert.equal(head.headers.get("Cache-Control"), "no-store");
		assert.equal(head.headers.get("Link"), `<${site}${page}>; rel="canonical"`);
	}
});

test("uses the direct copy's cache policy for HEAD and revalidation only on explicit URLs", async () => {
	for (const path of ["/index.md", "/docs/cli.md", "/docs/cli.md.txt", "/docs/cli/"]) {
		const expected = path === "/docs/cli/" ? "no-store" : copyCacheControl;
		const head = await fetchPage(path, "text/markdown", "HEAD");
		assert.equal(head.body, null);
		assert.equal(head.headers.get("Cache-Control"), expected);
		const validated = await fetchPage(path, "text/markdown", "GET", () => new Response(null, {
			status: 304, headers: { "Cache-Control": "private, no-store", ETag: '"v1"' },
		}));
		assert.equal(validated.status, 304);
		assert.equal(validated.headers.get("Cache-Control"), expected);
		assert.equal(validated.headers.get("ETag"), '"v1"');
	}
});

test("never caches partial or failed Markdown responses as complete copies", async () => {
	for (const status of [206, 404, 416, 500]) {
		const response = await fetchPage("/docs/cli.md", "text/markdown", "GET", () => new Response("Partial or missing", {
			status, headers: { "Cache-Control": "public, max-age=60" },
		}));
		assert.equal(response.status, status);
		assert.equal(response.headers.get("Cache-Control"), "no-store");
	}
});

test("rejects writes to docs pages and Markdown copies", async () => {
	for (const path of ["/docs/", "/docs/cli/", "/index.md", "/docs/cli.md"]) {
		const post = await fetchPage(path, "text/markdown", "POST");
		assert.equal(post.status, 405);
		assert.equal(post.headers.get("Allow"), "GET, HEAD");
	}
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
	assert.doesNotMatch(message, /Search documentation|Popular/);
	for (const path of [
		"/docs/", "/docs/llms.txt", "/llms.txt", "/docs/mcp-on-studio/",
		"/docs/agent-skills-wordpress-studio/", "/docs/cli/", "/wp-sitemap.xml",
	]) {
		assert.ok(message.includes(`](${site}${path})`), `Missing recovery link to ${path}`);
	}
});
