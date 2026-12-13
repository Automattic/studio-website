# WordPress Remix

WordPress Remix is the showcase of WordPress sites to start from, at `wordpress.studio/remix`: our featured starter sites and the sites people propose, once the team approves them. Every site has its own page with **Remix in WordPress Studio**, which opens it in WordPress Studio as a new site of the visitor's own. WordPress Studio lists the same sites (`GET /api/remix`) where you pick a Blueprint for a new site.

A WordPress Studio preview that allows remixes carries its own Blueprint bundle (from `studio export <file>.zip --mode blueprint`) on the preview's host, and its badge (“Made with WordPress Studio · Build one like this”) links to `https://wordpress.studio/remix/site/?blueprint=<bundle>&preview=<preview>&title=<title>`. That page offers **Remix in WordPress Studio** and **Copy prompt** for the preview's bundle, straight from the preview, and **Propose it for WordPress Remix**. Nothing goes through this API until someone proposes the site.

Anyone proposes a community Blueprint on `/remix/propose`: a title, the link to its Blueprint bundle and, optionally, where to see it. The proposal is a line in a list; nothing is downloaded. The team reviews the list at `https://studio-remix.space.fast/review`: **Approve** downloads the bundle and keeps a copy here, so the site outlives its preview; **Discard** drops it. An approved site gets its page at `/remix/<id>` and goes on the showcase once the team adds a screenshot and lists it.

This folder is the API behind it: a Spacefast Functions worker in its own Space (`studio-remix` in the `studio` team), so worker code, uploaded bundles and secrets stay out of the website's Space, which is republished whole on every merge. The website's pages and WordPress Studio call it at the Space's own address, `https://studio-remix.space.fast/api/remix`, which any site may read. (wordpress.studio can't proxy it: Spacefast refuses a proxy to a Space.)

The pages are WordPress pages of the website, edited like the others:

| Page | |
|---|---|
| `remix` (`/remix`) | The showcase: Featured, then From the community. |
| `remix/propose` | Propose a community Blueprint: a form a preview's page fills with `?title=&blueprint=&preview=`. |
| `remix/site` | The page every site is shown on: `_redirects` serves it for `/remix/<id>`, and a preview's badge links to it with `?blueprint=&preview=&title=`. Hidden from search (`STUDIO_HIDDEN_PAGES`). |

`wp-content/themes/studio/assets/js/remix.js` fills them from `GET /api/remix` and `GET /api/remix/<id>`: the cards and a filter for each category the sites are in (`?category=` picks one), then the site's title, its picture, **Remix in WordPress Studio** (`wp-studio://add-site?blueprint_url=…&ref=remix`), **Copy prompt** (a prompt for any agent, or WordPress Studio's own, to make the site with `studio create --blueprint <bundle_url>`; in `assets/product/site.js`) and Download WordPress Studio, through `/invite/<code>` when the link has `invite`. For a preview it takes the bundle from `?blueprint=`, only when it is https and on the same host as `?preview=`, and adds **Propose it for WordPress Remix**, which fills the form on `/remix/propose` (`?title=&blueprint=&preview=`); the form posts to `POST /api/remix/proposals`. `utm_*` and `invite` are kept on every link. A removed or unknown site shows “This site is no longer available”. The lists and buttons are the `remix-*` WordPress Studio components (`blocks/product-component/views/`). `STUDIO_REMIX_API` in `functions.php` is where they read from; set it in a local `mu-plugins` file to try the pages against `npm run dev` (which allows any origin).

## API

| URL | |
|---|---|
| `GET /api/remix` | The showcase, readable from any origin: `{ remixes: [{ id, url, bundle_url, screenshot_url, title, description, preview_url, featured, categories, updated }] }`, featured sites first in their order, then the listed ones, newest first. |
| `GET /api/remix/<id>` | One site, as in the showcase, listed or not. `404` unknown, `410` removed. |
| `POST /api/remix/proposals` | Anyone, from any origin. JSON `{ title, blueprint_url, preview_url? }`, https links to public hosts. → `201 { id }`; the same `blueprint_url` again → `200` with the waiting proposal's id. At most 300 proposals wait at once (`429` beyond). |

The rest is the team's (`Authorization: Bearer <ADMIN_TOKEN>`; `401` without it, `403` with another):

| URL | |
|---|---|
| `GET /api/remix/proposals` | `{ proposals: [{ id, title, blueprint_url, preview_url, created }], waiting: [sites as in the showcase] }`: the proposals, oldest first, and the sites neither listed nor featured. |
| `POST /api/remix/proposals/<id>/approve` | Downloads the bundle (checked as an upload) and keeps it as a new site, off the showcase. → `201 { id, url, bundle_url }`; `502` when the link doesn't answer, `422` when it isn't a bundle. |
| `DELETE /api/remix/proposals/<id>` | Discards the proposal. → `204` |
| `POST /api/remix` | Our own starter site. Body: the zip (`application/zip`). Headers: `X-Remix-Title` (URI-encoded), optional `X-Remix-Preview-Url` (https). → `201 { id, url, bundle_url }` |
| `PUT /api/remix/<id>` | Replace the bundle, title and preview link. → `200 { id, url, bundle_url }` |
| `PUT /api/remix/<id>/screenshot` | The site's screenshot (PNG, JPEG or WebP, at most 2 MiB). → `200 { …, screenshot_url }` |
| `PATCH /api/remix/<id>` | JSON with any of `featured` (order, `0` takes it off), `listed` (`true` puts the site on the showcase), `title`, `description`, `categories` (up to 5 names, such as `["Blog"]`; the showcase's filters). A site needs a screenshot first. |
| `DELETE /api/remix/<id>` | Remove the site, its bundle and screenshot. → `204` |

| File | |
|---|---|
| `/api/remix/<id>.zip` | The bundle. `?v=<updated>` (as `bundle_url` gives it) is cached for a year; without it, for a minute. |
| `/api/remix/<id>/screenshot` | The screenshot, cached the same way. |

Uploads must be a zip of at most 50 MiB with one `blueprint.json` (at the root or in one folder) holding a JSON object.

## How it works

- **The review page** (`/review`, `space/lib/review-page.js`) is served to anyone and holds no data: it asks for the team key once, keeps it in that browser, and calls the API with it. To also keep the page itself to the team, give `/review` a team-only Spacefast Grant (`sf share grant --to team --path '/review*' --role viewer`) and leave it out of the public one.
- **Files** are stored in the Space's app storage through the Spacefast API, as private objects of at most 5 MiB (Spacefast's per-object limit), so a bundle is kept as up to ten parts, written at once, and read back as one stream. Workers have no storage binding, so the worker holds an API key, `STORAGE_TOKEN`, that can only reach this Space.
- **Rows** are in the Space DB (`env.DB`), table `remix`: `id, user_id, title, description, preview_url, size, parts, screenshot, screenshot_type, featured, listed, categories, created, updated, removed` (`user_id` is `0`, the team, for every site), and table `proposal`: `id, title, blueprint_url, preview_url, created`. Functions have no migration step; the worker creates the table on first use, and adds columns that came later.

## Settings

Space variables (`sf env set NAME --space studio-remix`, secrets unless noted):

| Name | |
|---|---|
| `STORAGE_TOKEN` | Spacefast API key with storage read and write on this Space only. |
| `SPACE_ID` | This Space's id (`spc_…`), not secret. |
| `ADMIN_TOKEN` | The team's key, for the review page, curating, our own uploads and takedowns. |
| `PUBLIC_ORIGIN` | Optional, not secret. The origin of the sites' pages in the links the store returns; `https://wordpress.studio` by default. |
| `FILES_ORIGIN` | Optional, not secret. The origin of the bundles and screenshots; `https://studio-remix.space.fast` by default. |

## Develop and test

`sf dev` doesn't run Functions, so `dev/server.mjs` runs the worker behind a Node server, with SQLite for `env.DB` and the storage API in memory:

```bash
npm test                 # the team's POST → PUT → screenshot → DELETE, the showcase, a proposal approved and listed, and the refusals
npm run dev              # the store on http://127.0.0.1:8787, its review page at /review, and the team key
```

`BUNDLE=<file> BUNDLE_2=<file> npm test` runs the round trip with real bundles from `studio export <file>.zip --mode blueprint`.

## Deploy

The [Deploy WordPress Remix workflow](../.github/workflows/deploy-remix-store.yml) tests and publishes `space/` on every push to `main` that touches this folder (the website's deploy skips it). It uses the website's deploy key, the repository secret `SPACEFAST_TOKEN`; if that key turns out to be limited to the website's Space, give this workflow a key of its own. By hand:

```bash
npm test && sf publish space --team studio --space studio-remix
```
