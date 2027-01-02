// Render a title card for the docs overview and each article in the exported index.
import { createDocument } from "@mixmark-io/domino";
import { createCanvas, GlobalFonts, Path2D } from "@napi-rs/canvas";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const assets = new URL("../wp-content/themes/studio/assets/", import.meta.url);
const inter = readFileSync(new URL("fonts/inter/inter-400-700-latin.woff2", assets));
if (!GlobalFonts.register(inter, "DocsInter")) throw new Error("Could not load Inter for docs share images.");
const mono = readFileSync(new URL("fonts/geist-mono/geist-mono-400-500-latin.woff2", assets));
if (!GlobalFonts.register(mono, "DocsMono")) throw new Error("Could not load Geist Mono for docs share images.");
const logo = readFileSync(new URL("product/wordpress-mark.svg", assets), "utf8");
const mark = new Path2D(logo.match(/ d="([^"]+)"/)[1]);

const width = 1200;
const height = 630;
const inset = 64;
const markSize = 72;
const textWidth = width - 2 * inset;
const titleSize = 80;
const background = "#0E0E0E";
const foreground = "#EBEBEB";
const fallback = "/wp-content/themes/studio/assets/images/share.png";
const socialImages = ["og:image", "twitter:image"];

function titleFont(ctx, size) {
	ctx.font = `400 ${size}px DocsInter`;
	ctx.letterSpacing = `${-0.055 * size}px`;
}

// Balance wrapped lines without splitting the product name. Leave the
// fallback in place if even the smallest heading would clip.
function titleLayout(ctx, title) {
	const words = title.replaceAll("WordPress Studio", "WordPress\u00a0Studio").split(/ +/);
	const measure = (text) => ctx.measureText(text).width;
	titleFont(ctx, titleSize);
	const single = Math.min(titleSize, Math.floor(titleSize * textWidth / measure(title)));
	if (single >= 76) {
		titleFont(ctx, single);
		if (measure(title) <= textWidth) return { lines: [title], size: single };
	}

	function wrap(limit) {
		const lines = [];
		let line = "";
		for (const word of words) {
			if (line && measure(line + " " + word) > limit) {
				lines.push(line);
				line = "";
			}
			line = line ? line + " " + word : word;
		}
		return [...lines, line];
	}
	for (let size = titleSize; size >= 52; size -= 2) {
		titleFont(ctx, size);
		const lines = wrap(textWidth);
		if (lines.length > 3 || lines.some(line => measure(line) > textWidth)) continue;
		let low = Math.max(...words.map(measure));
		let high = textWidth;
		while (high - low > 1) {
			const mid = (high + low) / 2;
			if (wrap(mid).length > lines.length) low = mid;
			else high = mid;
		}
		return { lines: wrap(high), size };
	}
}

export function renderDocsShareImage(page) {
	const overview = page.path === "";
	const title = overview ? "Documentation" : page.title?.trim();
	if (!title) return;
	const canvas = createCanvas(width, height);
	const ctx = canvas.getContext("2d");
	ctx.lang = "en";
	ctx.fillStyle = background;
	ctx.fillRect(0, 0, width, height);

	// Scale the 28px app mark from the site header's wordmark.css.
	const scale = markSize / 28;
	ctx.fillStyle = foreground;
	ctx.beginPath();
	ctx.roundRect(inset, inset, markSize, markSize, Math.round(6 * scale));
	ctx.fill();
	ctx.save();
	ctx.translate(inset + 3.5 * scale, inset + 3.5 * scale);
	ctx.scale(21 * scale / 760, 21 * scale / 760);
	ctx.fillStyle = background;
	ctx.fill(mark, "evenodd");
	ctx.restore();

	// Anchor the title to the docs address. Longer titles grow upward.
	const address = "wordpress.studio/docs";
	ctx.font = "400 32px DocsMono";
	ctx.letterSpacing = "-0.75px";
	ctx.fillStyle = "#848484";
	const baseline = height - inset - ctx.measureText(address).actualBoundingBoxDescent;
	ctx.fillText(address, inset + ctx.measureText(address).actualBoundingBoxLeft, baseline);

	const layout = titleLayout(ctx, title);
	if (!layout) return;
	const { lines, size } = layout;
	ctx.fillStyle = foreground;
	const lineHeight = size + 2;
	const first = baseline - 62 - (lines.length - 1) * lineHeight;
	lines.forEach((line, i) => {
		const left = inset + ctx.measureText(line).actualBoundingBoxLeft;
		ctx.fillText(line, left, first + i * lineHeight);
	});

	const alt = overview ? "WordPress Studio documentation" : title;
	return { png: canvas.toBuffer("image/png"), alt };
}

// Parse only the image tags. Serializing the whole head would also rewrite
// scripts and styles, and the application JSON-LD should keep the home image.
function imageTags(head) {
	const tags = new Map();
	for (const raw of head.match(/<(?:meta|link)\b[^>]*>/gi) ?? []) {
		if (!/og:image|twitter:image|image_src/.test(raw)) continue;
		const element = createDocument(raw).head.firstElementChild;
		const key = element.getAttribute("property") ?? element.getAttribute("name") ?? element.getAttribute("rel");
		tags.set(key, { raw, element });
	}
	return tags;
}

export function writeDocsShareImages(dist, pages) {
	let count = 0;
	for (const page of pages) {
		const { origin, pathname } = new URL(page.url);
		if (!pathname.startsWith("/docs/")) continue;
		const file = join(dist, pathname, "index.html");
		const html = readFileSync(file, "utf8");
		const end = html.indexOf("</head>");
		if (end === -1) continue;
		let head = html.slice(0, end);
		const tags = imageTags(head);
		// Only replace the theme fallback. Leave any featured image in place.
		const usesFallback = socialImages.every(key => {
			const image = tags.get(key)?.element.getAttribute("content");
			return image === fallback || image === origin + fallback;
		});
		if (!usesFallback) continue;

		const card = renderDocsShareImage(page);
		if (!card) continue;
		// Version each PNG independently so editing a title doesn't invalidate
		// the theme or every screenshot in the uploads tree.
		const hash = createHash("sha256").update(card.png).digest("hex").slice(0, 16);
		const path = `/site-assets/${hash}/docs/share.png`;
		const output = join(dist, path);
		mkdirSync(dirname(output), { recursive: true });
		writeFileSync(output, card.png);

		const link = tags.get("image_src");
		if (link) {
			link.element.setAttribute("href", path);
			head = head.replace(link.raw, () => link.element.outerHTML);
		}
		for (const key of socialImages) {
			const image = tags.get(key);
			image.element.setAttribute("content", origin + path);
			const previous = tags.get(key + ":alt");
			const alt = previous?.element ?? image.element.cloneNode(false);
			alt.setAttribute(key === "og:image" ? "property" : "name", key + ":alt");
			alt.setAttribute("content", card.alt);
			if (previous) head = head.replace(previous.raw, () => alt.outerHTML);
			head = head.replace(image.raw, () => image.element.outerHTML + (previous ? "" : "\n" + alt.outerHTML));
		}
		writeFileSync(file, head + html.slice(end));
		count++;
	}
	return count;
}
