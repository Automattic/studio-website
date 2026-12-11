// Finalize the static site in dist/ for Spacefast.
//
// Spacefast renders every uploaded .md file as an HTML page and stops serving the file itself,
// which would take the Markdown copies of the docs pages (and llms.txt's links to them) offline.
// Each .md under /docs becomes .md.txt and a rewrite keeps the .md URL, served as text/markdown.
//
// Usage: node scripts/finalize-site.mjs dist

import { appendFileSync, existsSync, readdirSync, readFileSync, renameSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fingerprintAssets } from "./fingerprint-assets.mjs";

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
appendFileSync(join(dist, "_headers"), `\n# Markdown copies of the docs pages\n${headers.join("\n")}\n`);
appendFileSync(join(dist, "_redirects"), `\n# Markdown copies of the docs pages (Spacefast would render a .md file as a page)\n${rewrites.join("\n")}\n`);

console.log(`Finalized dist/docs: ${rewrites.length} Markdown copies behind rewrites.`);

// The theme uses the same redirects in a local WordPress Studio preview.
const retired = JSON.parse(readFileSync(new URL("../wp-content/themes/studio/marketing-redirects.json", import.meta.url), "utf8"));
const marketing = Object.entries(retired).flatMap(([from, to]) => [from, from + "/"].map(path => path + "  " + to + "  301"));
appendFileSync(join(dist, "_redirects"), "\n# Retired marketing pages\n" + marketing.join("\n") + "\n");
console.log(`Fingerprinted ${fingerprintAssets(dist)} public assets.`);
