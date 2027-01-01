// Read the same WordPress blocks a visitor sees. The demos also contain text
// (sample conversations, sites and terminal output) that isn't page copy.
import { createDocument } from "@mixmark-io/domino";
import TurndownService from "turndown";

const markdown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" });
markdown.addRule("decorations", { filter: ["svg", "img"], replacement: () => "" });
markdown.addRule("question", {
	filter: "summary",
	replacement: (content) => "### " + content,
});
markdown.addRule("command", {
	filter: "tr",
	replacement: (_, row) => "- " + Array.from(row.cells, cell => markdown.turndown(cell)).join(" — ") + "\n",
});

export function productMarkdown(html, canonical) {
	const main = createDocument(html).querySelector("main");
	if (!main?.querySelector("h1")) {
		throw new Error(`Missing page heading for ${canonical}`);
	}
	for (const link of main.querySelectorAll("a[href]")) {
		link.setAttribute("href", new URL(link.getAttribute("href"), canonical).href);
	}
	// Keep labels and descriptions distinct when CSS spacing is gone.
	for (const detail of main.querySelectorAll(".platform a .hint, .rows .label + .meta, .release .divider")) {
		detail.before(" · ");
	}

	// Each testimonial includes its own attribution. Keep those together.
	const blocks = main.querySelectorAll([
		"h1.wp-block-post-title", ".wp-block-heading", ".wp-block-paragraph", ".wp-block-list", ".wp-block-quote",
		".wp-block-code", ".wp-block-table", ".wp-block-details > summary",
		".platform", ".release", "[data-dl=hero]", ".ctas [data-install-command]",
	].join(","));
	const sections = [];
	for (const block of blocks) {
		if (block.parentElement.closest(".wp-block-quote, .wp-block-list")) continue;
		if (block.matches("h1")) {
			// A second line in the hero is a subtitle, not part of the Markdown heading.
			sections.push(markdown.turndown(block.outerHTML).replace(/  \n/, "\n\n"));
		} else if (block.matches("[data-dl=hero]")) {
			sections.push(`[${block.querySelector(".for-unknown").textContent}](${block.href})`);
		} else if (block.matches("[data-install-command]")) {
			for (const command of block.querySelectorAll(".for-unix, .for-windows")) {
				command.querySelector(".muted")?.remove();
				sections.push("```\n" + command.textContent.trim() + "\n```");
			}
		} else if (block.matches(".platform")) {
			const heading = block.querySelector("h2").textContent.trim();
			const links = Array.from(block.querySelectorAll("a, code"), item => "- " + markdown.turndown(item.outerHTML));
			sections.push(`## ${heading}\n\n${block.querySelector(".req").textContent}\n\n${links.join("\n")}`);
		} else {
			sections.push(markdown.turndown(block.outerHTML));
		}
	}
	const body = sections.filter(Boolean).join("\n\n");
	if (!body.startsWith("# ") || !body.includes("\n\n")) {
		throw new Error(`Incomplete Markdown for ${canonical}`);
	}
	return body + "\n";
}
