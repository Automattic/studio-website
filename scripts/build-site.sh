#!/usr/bin/env bash
# Build the whole of wordpress.studio into dist/: the docs imported into WordPress from the markdown in
# Automattic/studio, the static export of the WordPress site (pages and docs alike), and the root files
# Spacefast reads (_redirects, _headers, robots.txt, llms.txt). Publish the result with `sf publish dist`
# (the Spacefast CLI).
#
# Needs the Studio CLI with `export-static` (Automattic/studio#5567) and Node 22 or later with the
# dependencies installed (`npm install` in the repository root). The site is the repository root; set
# STUDIO_SITE to build from another Studio site that runs this checkout (a dev site with symlinks).
# GITHUB_TOKEN (or GH_TOKEN) raises the GitHub API limit the staging script hits for the pages' update dates.
# DOCS_ALLOW_DRIFT=1 builds even when docs pages were edited in WordPress (the import overwrites them).
set -euo pipefail
cd "$(dirname "$0")/.."
site="${STUDIO_SITE:-$PWD}"

# The export needs `studio export-static`, which the released CLI does not have yet (Automattic/studio#5567).
# Use the `studio` on PATH when it has the command; else the CLI built from that branch next to this
# checkout (../studio-spacefast, see the README) or at STUDIO_EXPORT_CLI; else stop before changing anything.
if ! studio --help 2>&1 | grep -q "export-static"; then
	for candidate in "${STUDIO_EXPORT_CLI:-}" "$PWD/../studio-spacefast/bin/studio"; do
		if [[ -n "$candidate" && -x "$candidate" ]] && "$candidate" --help 2>&1 | grep -q "export-static"; then
			echo "Using $candidate for export-static (the installed Studio CLI has no such command yet)."
			PATH="$(dirname "$candidate"):$PATH"
			export PATH
			break
		fi
	done
	if ! studio --help 2>&1 | grep -q "export-static"; then
		echo "The Studio CLI on PATH has no export-static command, and no CLI built from Automattic/studio#5567 was found." >&2
		echo "Build it as the README's Publishing section describes (../studio-spacefast), or point STUDIO_EXPORT_CLI at its studio binary." >&2
		exit 1
	fi
fi

studio wp --path "$site" plugin is-active studio-docs 2>/dev/null || studio wp --path "$site" plugin activate studio-docs

# A docs page edited in the WordPress editor is live on the next deploy and overwritten by the import
# below. Stop while there is such an edit (checked against the staged files of the last import, so
# before restaging), unless DOCS_ALLOW_DRIFT=1 says to overwrite the edits on purpose.
echo "Checking for docs edited in WordPress…"
drift_count="$(studio wp --path "$site" wp-docs drift --format=count 2>/dev/null || true)"
if [[ ! "$drift_count" =~ ^[0-9]+$ ]]; then
	echo "The drift check did not run (studio wp wp-docs drift --format=count printed: ${drift_count:-nothing})." >&2
	exit 1
fi
if [[ "$drift_count" != "0" ]]; then
	studio wp --path "$site" wp-docs drift || true
	if [[ "${DOCS_ALLOW_DRIFT:-}" == "1" ]]; then
		echo "DOCS_ALLOW_DRIFT=1: building anyway; the import overwrites the edits listed above."
	else
		cat >&2 <<'DRIFT'

The docs pages listed above were edited in WordPress since their import, and the import would overwrite
those edits. Decide first:
  Keep them:        node scripts/reconcile-docs.mjs     writes them back as Markdown and shows the diff
                                                        against Automattic/studio; --pr opens the pull request
  Discard them:     studio wp wp-docs drift --reset     re-imports the staged pages over the edits
  Overwrite anyway: DOCS_ALLOW_DRIFT=1 scripts/build-site.sh
DRIFT
		exit 1
	fi
fi

echo "Staging the docs from Automattic/studio…"
node scripts/build-docs-manifest.mjs

echo "Importing the docs into WordPress…"
studio wp --path "$site" wp-docs import --force --manifest="$PWD/build/docs/manifest.json"

# The export refuses an output folder inside the site, so it goes to a temporary folder
# first and becomes dist/ afterwards.
echo "Exporting the WordPress site…"
export_dir="$(mktemp -d "${TMPDIR:-/tmp}/studio-website-static.XXXXXX")"
trap 'rm -rf "$export_dir"' EXIT
studio export-static "$export_dir" --path "$site" --overwrite
rm -rf dist
mv "$export_dir" dist

for file in _redirects _headers robots.txt llms.txt favicon.ico apple-touch-icon.png; do
	cp "$file" dist/
done
# The crawler skips symlinked theme and plugin directories in a worktree preview.
# Some fonts, demo artwork, and block scripts are also loaded only after interaction.
for package in wp-content/themes/studio wp-content/plugins/studio-docs; do
	mkdir -p "dist/$package/assets"
	cp -R "$package/assets/." "dist/$package/assets/"
	for file in "$package"/style.css "$package"/blocks/*/{style.css,view.js}; do
		[[ -f "$file" ]] || continue
		mkdir -p "dist/$(dirname "$file")"
		cp "$file" "dist/$file"
	done
done
# Spacefast renders .md files as pages: see the script.
node scripts/finalize-site.mjs dist

echo "Site built in dist/ ($(find dist -type f | wc -l | tr -d ' ') files)"
