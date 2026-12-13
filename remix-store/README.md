# WordPress Remix

WordPress Remix is the showcase of WordPress sites to start from, at `wordpress.studio/remix`: our featured starter sites and the sites people share from WordPress Studio. Every site has its own page with **Remix in WordPress Studio**, which opens it in WordPress Studio as a new site of the visitor's own. WordPress Studio lists the same sites (`GET /api/remix`) where you pick a Blueprint for a new site.

When a WordPress Studio preview allows remixes, `studio preview create/update` uploads a Blueprint bundle of the site here, and the preview's badge (“Made with WordPress Studio · Build one like this”) links to the site's page. A shared site is on the showcase only once the team lists it.

This folder is the API behind it: a Spacefast Functions worker in its own Space (`studio-remix` in the `studio` team), so worker code, uploaded bundles and secrets stay out of the website's Space, which is republished whole on every merge. The website's pages and WordPress Studio call it at the Space's own address, `https://studio-remix.space.fast/api/remix`, which any site may read. (wordpress.studio can't proxy it: Spacefast refuses a proxy to a Space.)

The pages are WordPress pages of the website, edited like the others:

| Page | |
|---|---|
| `remix` (`/remix`) | The showcase: Featured, then From the community. |
| `remix/site` | The page every site is shown on: `_redirects` serves it for `/remix/<id>`. Hidden from search (`STUDIO_HIDDEN_PAGES`). |

`wp-content/themes/studio/assets/js/remix.js` fills them from `GET /api/remix` and `GET /api/remix/<id>`: the cards and a filter for each category the sites are in (`?category=` picks one), then the site's title, its picture, **Remix in WordPress Studio** (`wp-studio://add-site?blueprint_url=…&ref=remix`), **Copy prompt** (a prompt for any agent, or WordPress Studio's own, to make the site with `studio create --blueprint <bundle_url>`; in `assets/product/site.js`) and Download WordPress Studio, through `/invite/<code>` when the link has `invite`. `utm_*` and `invite` are kept on every link. A removed or unknown site shows “This site is no longer available”. The lists and buttons are the `remix-*` WordPress Studio components (`blocks/product-component/views/`). `STUDIO_REMIX_API` in `functions.php` is where they read from; set it in a local `mu-plugins` file to try the pages against `npm run dev` (which allows any origin).

## API

| URL | |
|---|---|
| `GET /api/remix` | The showcase, readable from any origin: `{ remixes: [{ id, url, bundle_url, screenshot_url, title, description, preview_url, featured, categories, updated }] }`, featured sites first in their order, then the listed ones, newest first. |
| `GET /api/remix/<id>` | One site, as in the showcase, listed or not. `404` unknown, `410` removed. |
| `POST /api/remix` | New site. Body: the zip (`application/zip`). Headers: `Authorization: Bearer <ticket>`, `X-Remix-Title` (URI-encoded), optional `X-Remix-Preview-Url` (https). → `201 { id, url, bundle_url }` |
| `PUT /api/remix/<id>` | Replace the bundle, title and preview link. Only the person who shared it. → `200 { id, url, bundle_url }` |
| `PUT /api/remix/<id>/screenshot` | The site's screenshot (PNG, JPEG or WebP, at most 2 MiB). → `200 { …, screenshot_url }` |
| `PATCH /api/remix/<id>` | The team only (`Bearer <ADMIN_TOKEN>`). JSON with any of `featured` (order, `0` takes it off), `listed` (`true` puts a shared site on the showcase), `title`, `description`, `categories` (up to 5 names, such as `["Blog"]`; the showcase's filters). A site needs a screenshot first. |
| `DELETE /api/remix/<id>` | Remove the site, its bundle and screenshot. The person who shared it, or the team for a takedown. → `204` |

Our own starter sites are uploaded with `Bearer <ADMIN_TOKEN>` in place of a ticket, then given a screenshot and featured.

| File | |
|---|---|
| `/api/remix/<id>.zip` | The bundle. `?v=<updated>` (as `bundle_url` gives it) is cached for a year; without it, for a minute. |
| `/api/remix/<id>/screenshot` | The screenshot, cached the same way. |

Uploads must be a zip of at most 50 MiB with one `blueprint.json` (at the root or in one folder) holding a JSON object.

## How it works

- **Tickets.** WordPress Studio never sends its WordPress.com token here. It asks WordPress.com for a ticket (`POST /wpcom/v2/studio-app/remix-ticket` → `{ ticket }`): an HS256 JWT with `sub` (the WordPress.com user id), `aud: "wordpress.studio/remix"`, `iat` and `exp`, valid for at most 15 minutes, signed with `TICKET_SECRET`. The worker checks the signature, the audience and the times, and keeps `sub` as the site's owner.
- **Files** are stored in the Space's app storage through the Spacefast API, as private objects of at most 5 MiB (Spacefast's per-object limit), so a bundle is kept as up to ten parts, written at once, and read back as one stream. Workers have no storage binding, so the worker holds an API key, `STORAGE_TOKEN`, that can only reach this Space.
- **Rows** are in the Space DB (`env.DB`), table `remix`: `id, user_id, title, description, preview_url, size, parts, screenshot, screenshot_type, featured, listed, categories, created, updated, removed`. Functions have no migration step; the worker creates the table on first use, and adds columns that came later.

## Settings

Space variables (`sf env set NAME --space studio-remix`, secrets unless noted):

| Name | |
|---|---|
| `TICKET_SECRET` | Shared with WordPress.com, which signs the tickets. |
| `STORAGE_TOKEN` | Spacefast API key with storage read and write on this Space only. |
| `SPACE_ID` | This Space's id (`spc_…`), not secret. |
| `ADMIN_TOKEN` | The team's key, for curating, our own uploads and takedowns. |
| `PUBLIC_ORIGIN` | Optional, not secret. The origin of the sites' pages in the links the store returns; `https://wordpress.studio` by default. |
| `FILES_ORIGIN` | Optional, not secret. The origin of the bundles and screenshots; `https://studio-remix.space.fast` by default. |

## Develop and test

`sf dev` doesn't run Functions, so `dev/server.mjs` runs the worker behind a Node server, with SQLite for `env.DB` and the storage API in memory:

```bash
npm test                 # POST → site → bundle → PUT → screenshot → DELETE, the showcase, and the refusals
npm run dev              # the store on http://127.0.0.1:8787, a ticket for user 1 and the admin token
```

`BUNDLE=<file> BUNDLE_2=<file> npm test` runs the round trip with real bundles from `studio export <file>.zip --mode blueprint`.

## Deploy

The [Deploy WordPress Remix workflow](../.github/workflows/deploy-remix-store.yml) tests and publishes `space/` on every push to `main` that touches this folder (the website's deploy skips it). It uses the website's deploy key, the repository secret `SPACEFAST_TOKEN`; if that key turns out to be limited to the website's Space, give this workflow a key of its own. By hand:

```bash
npm test && sf publish space --team studio --space studio-remix
```
