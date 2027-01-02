import Negotiator from "negotiator";

const htmlType = "text/html; charset=utf-8";
const markdownType = "text/markdown; charset=utf-8";
// Match the static files' policy on wordpress.studio. Spacefast's internal asset relay sends private, no-store.
const copyCacheControl = "public, s-maxage=82800, max-age=0, must-revalidate, stale-while-revalidate=3600";

function prefersMarkdown(accept) {
	// Wildcards alone should never opt a browser into Markdown.
	if (!accept?.toLowerCase().includes("text/markdown")) return false;
	const negotiator = new Negotiator({ headers: { accept } });
	return negotiator.mediaType([htmlType, markdownType]) === markdownType;
}

export function markdownWorker(routes, notFound) {
	const docs = new Map();
	const copies = new Map();
	for (const [route, canonical] of routes) {
		const page = { canonical, file: route + ".txt" };
		const { pathname } = new URL(canonical);
		if (pathname.startsWith("/docs/")) docs.set(pathname, page);
		copies.set(route, page);
		// Spacefast applies the .md rewrite before dispatching to the Worker.
		copies.set(page.file, page);
	}

	return {
		async fetch(request, env) {
			const url = new URL(request.url);
			const doc = docs.get(url.pathname);
			const copy = copies.get(url.pathname);
			if (request.method !== "GET" && request.method !== "HEAD") {
				if (!doc && !copy) return env.ASSETS.fetch(request);
				return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
			}

			const preferred = prefersMarkdown(request.headers.get("Accept"));
			const markdown = copy ?? (preferred ? doc : null);
			if (markdown) url.pathname = markdown.file;
			let asset = await env.ASSETS.fetch(markdown ? new Request(url, request) : request);
			const { status } = asset;
			if (status === 404) {
				if (preferred) {
					asset = new Response(notFound, { headers: { "Content-Type": markdownType } });
				} else if (!asset.headers.has("Content-Type")) {
					// Some asset bindings return an empty miss instead of the site's 404.html.
					asset = await env.ASSETS.fetch(new Request(new URL("/404", url), { method: request.method }));
				}
			} else if (!doc && !copy) {
				return asset;
			}

			const headers = new Headers(asset.headers);
			if (doc || status === 404) {
				// Spacefast's shared cache keys on the URL and ignores Vary.
				headers.append("Vary", "Accept");
				headers.set("Cache-Control", "no-store");
			} else if (copy) {
				// A 304 refreshes the complete copy. A range or error must never replace it.
				headers.set("Cache-Control", status === 200 || status === 304 ? copyCacheControl : "no-store");
			}
			if (markdown && (status === 200 || status === 206 || status === 304)) {
				headers.set("Content-Type", markdownType);
				headers.set("Link", `<${markdown.canonical}>; rel="canonical"`);
			}
			return new Response(request.method === "HEAD" ? null : asset.body, { status, headers });
		},
	};
}
