// Finalize the static site in dist/ for Spacefast.
//
// Spacefast renders every uploaded .md file as an HTML page and stops serving the file itself,
// which would take the Markdown copies of the docs pages (and llms.txt's links to them) offline.
// Each .md becomes .md.txt and a rewrite keeps the .md URL, served as text/markdown.
//
// Usage: node scripts/finalize-site.mjs dist

import { appendFileSync, copyFileSync, existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fingerprintAssets } from "./fingerprint-assets.mjs";
import { productMarkdown } from "./product-markdown.mjs";

const dist = resolve(process.argv[2] ?? "dist");
const docs = join(dist, "docs");
const base = "/docs";

if (!existsSync(docs)) {
	console.error(`No docs in ${dist}: did the export include /docs/?`);
	process.exit(1);
}

const walk = (dir) =>
	readdirSync(dir, { withFileTypes: true, recursive: true })
		.filter((entry) => entry.isFile())
		.map((entry) => join(entry.parentPath, entry.name));

const { pages } = JSON.parse(readFileSync(join(docs, "index.json"), "utf8"));
const canonicalByMarkdownRoute = new Map(
	pages.map(({ md_url, url }) => [new URL(md_url).pathname, url]),
);
const markdownFiles = new Map(
	walk(docs)
		.filter((file) => file.endsWith(".md"))
		.map((file) => [`${base}/${relative(docs, file).split("\\").join("/")}`, file]),
);

for (const route of canonicalByMarkdownRoute.keys()) {
	if (!markdownFiles.has(route)) {
		throw new Error(`The documentation index links to ${route}, but the static export omitted it.`);
	}
}

// Only public WordPress pages get copies. The page sitemap excludes the
// unlisted start, checkout and confirmation pages, and all retired URLs.
const sitemap = readFileSync(join(dist, "wp-sitemap-posts-page-1.xml"), "utf8");
for (const [, canonical] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
	const { pathname } = new URL(canonical);
	const page = join(dist, pathname, "index.html");
	const html = readFileSync(page, "utf8");
	const route = pathname === "/" ? "/index.md" : pathname.replace(/\/$/, "") + ".md";
	const file = join(dist, route);
	const alternate = `<link rel="alternate" type="text/markdown" href="${route}">`;
	writeFileSync(file, productMarkdown(html, canonical));
	writeFileSync(page, html.replace("</head>", alternate + "\n</head>"));
	markdownFiles.set(route, file);
	canonicalByMarkdownRoute.set(route, canonical);
}

const rewrites = [];
const headers = [];
for (const [route, file] of markdownFiles) {
	renameSync(file, `${file}.txt`);
	rewrites.push(`${route}  ${route}.txt  200`);

	const fields = [route, "  Content-Type: text/markdown; charset=utf-8"];
	const canonical = canonicalByMarkdownRoute.get(route);
	if (canonical) {
		fields.push(`  Link: <${canonical}>; rel="canonical"`);
	}
	headers.push(fields.join("\n"));
}
appendFileSync(join(dist, "_headers"), `\n# Markdown copies of public pages and docs\n${headers.join("\n")}\n`);
appendFileSync(join(dist, "_redirects"), `\n# Markdown copies of public pages and docs (Spacefast would render a .md file as a page)\n${rewrites.join("\n")}\n`);

const routes = Array.from(canonicalByMarkdownRoute);
const notFound = productMarkdown(readFileSync(join(dist, "404.html"), "utf8"), "https://wordpress.studio/") + `
Check the [documentation index](https://wordpress.studio/docs/llms.txt) or [site index](https://wordpress.studio/llms.txt) for the right URL before guessing another path.

- [Connect an agent](https://wordpress.studio/docs/mcp-on-studio/) — set up MCP or an agent plugin
- [Agent skills](https://wordpress.studio/docs/agent-skills-wordpress-studio/) — find available skills
- [CLI reference](https://wordpress.studio/docs/cli/) — look up commands and options
- [Sitemap](https://wordpress.studio/wp-sitemap.xml)
`;
copyFileSync(new URL("./markdown-worker.mjs", import.meta.url), join(dist, "markdown-worker.mjs"));
writeFileSync(join(dist, "worker.mjs"), `import { markdownWorker } from "./markdown-worker.mjs";
export default markdownWorker(${JSON.stringify(routes)}, ${JSON.stringify(notFound)});
`);
writeFileSync(join(dist, "wrangler.jsonc"), JSON.stringify({
	main: "worker.mjs",
	compatibility_date: "2026-07-01",
	assets: {
		directory: ".",
		binding: "ASSETS",
		// Leave product HTML on the static cache path. Match both sides of each .md rewrite.
		run_worker_first: ["/docs/", "/docs/*/", "/*.md", "/*.md.txt"],
	},
}, null, 2) + "\n");

console.log(`Finalized dist: ${routes.length} Markdown copies, ${pages.length} docs pages with content negotiation.`);

// The theme uses the same redirects in a local WordPress Studio preview.
const retired = JSON.parse(readFileSync(new URL("../wp-content/themes/studio/marketing-redirects.json", import.meta.url), "utf8"));
const marketing = Object.entries(retired).flatMap(([from, to]) => [from, from + "/"].map(path => path + "  " + to + "  301"));
appendFileSync(join(dist, "_redirects"), "\n# Retired marketing pages\n" + marketing.join("\n") + "\n");
console.log(`Fingerprinted ${fingerprintAssets(dist)} public assets.`);
