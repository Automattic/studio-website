import { createDocument } from "@mixmark-io/domino";
import { loadImage } from "@napi-rs/canvas";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { renderDocsShareImage, writeDocsShareImages } from "./docs-share-images.mjs";
import { fingerprintAssets } from "./fingerprint-assets.mjs";

const origin = "https://wordpress.studio";
const fallback = "/wp-content/themes/studio/assets/images/share.png";

function fixture(t) {
	const dist = mkdtempSync(join(tmpdir(), "docs-share-"));
	t.after(() => rmSync(dist, { recursive: true, force: true }));
	mkdirSync(dirname(join(dist, fallback)), { recursive: true });
	writeFileSync(join(dist, fallback), "original artwork");
	function page(path, title, image = fallback) {
		const directory = join(dist, "docs", path);
		mkdirSync(directory, { recursive: true });
		writeFileSync(join(directory, "index.html"), `<head>
<link rel="image_src" href="${image}">
<meta property="og:image" content="${origin}${image}">
<meta property="og:image:alt" content="Existing artwork">
<meta name="twitter:image" content="${image}">
<script type="application/ld+json">{"image":"${origin}${fallback}"}</script>
</head><body><img src="${fallback}"></body>`);
		return { path, title, group_title: path ? "Build with AI" : "", url: origin + "/docs/" + path };
	}
	const read = ({ path }) => readFileSync(join(dist, "docs", path, "index.html"), "utf8");
	return { dist, page, read };
}

test("the docs overview and nested articles get separate PNGs with matching share metadata", async (t) => {
	const { dist, page, read } = fixture(t);
	const overview = page("", "WordPress Studio");
	const article = page("agents/example/", 'Use "quotes" & <code> in WordPress Studio');
	const pages = [overview, article];
	writeFileSync(join(dist, "index.html"), read(overview));
	assert.equal(writeDocsShareImages(dist, pages), 2);
	fingerprintAssets(dist);

	const home = createDocument(readFileSync(join(dist, "index.html"), "utf8"));
	const original = home.querySelector('[property="og:image"]').getAttribute("content");
	assert.match(original, /^https:\/\/wordpress\.studio\/site-assets\/[a-f0-9]+\/themes\/studio\/assets\/images\/share\.png$/);
	assert.equal(readFileSync(join(dist, new URL(original).pathname), "utf8"), "original artwork");
	const paths = new Set();
	for (const item of pages) {
		const doc = createDocument(read(item));
		const path = doc.querySelector('[rel="image_src"]').getAttribute("href");
		assert.match(path, /^\/site-assets\/[a-f0-9]{16}\/docs\/share\.png$/);
		paths.add(path);
		const image = await loadImage(readFileSync(join(dist, path)));
		assert.deepEqual([image.width, image.height], [1200, 630]);
		const meta = (name) => doc.querySelector(`[property="${name}"], [name="${name}"]`).getAttribute("content");
		for (const key of ["og:image", "twitter:image"]) {
			assert.equal(meta(key), origin + path);
			assert.equal(meta(key + ":alt"), item === overview ? "WordPress Studio documentation" : article.title);
		}
		assert.equal(JSON.parse(doc.querySelector("script").textContent).image, origin + fallback);
		assert.equal(doc.querySelector("img").getAttribute("src"), new URL(original).pathname);
	}
	assert.equal(paths.size, 2);
});

test("only docs with the default artwork and a usable title are replaced", (t) => {
	const { dist, page, read } = fixture(t);
	const pages = [
		page("featured/", "Featured", "/wp-content/uploads/featured.jpg"),
		page("empty/", " "),
		page("unbreakable/", "W".repeat(80)),
	];
	const before = pages.map(read);
	assert.equal(writeDocsShareImages(dist, [...pages, { url: origin + "/" }]), 0);
	assert.deepEqual(pages.map(read), before);
});

test("changing the article title changes the card, but sidebar labels and groups do not", () => {
	const page = { title: "Choosing an AI model tier in WordPress Studio\u00a0Code", group_title: "Build with AI" };
	const { png } = renderDocsShareImage(page);
	assert.ok(!png.equals(renderDocsShareImage({ ...page, title: "Image generation" }).png));
	assert.ok(png.equals(renderDocsShareImage({ ...page, group_title: "Help", label: "Example" }).png));
});
