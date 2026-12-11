---
name: WordPress Studio
description: Build WordPress sites with AI on your computer.
colors:
  background: "#FDFCFC"
  surface: "#F1F0EE"
  text: "#000000"
  muted: "#777169"
  dark-background: "#0E0E0E"
  dark-surface: "#232323"
  dark-text: "#EBEBEB"
  dark-muted: "#848484"
typography:
  body:
    fontFamily: Inter
    fontSize: 1rem
    lineHeight: 1.5
  display:
    fontFamily: Inter
    fontWeight: 400
    letterSpacing: -0.04em
  code:
    fontFamily: Geist Mono
---

# WordPress Studio

## Product pages

The homepage introduces the app with a two-line headline, a download action, a copyable setup prompt and a working illustration of the desktop and terminal experiences. The Agents page demonstrates what an external coding agent can do. Developers and CLI pair a pixel display face with monospaced commands. Download gives each supported desktop platform a card. Start and the download confirmation link people into the app and the documentation.

The unlisted Cloud plans at `/cloud/` retain their existing header, footer, typography and billing controls.

The homepage shows a curated set of testimonials under “What people are saying.” A masonry-style layout of cards uses three columns on desktop, two on tablets and one on phones. The cards use the standard body text (`--text-base`, `--leading-body`), the same as the feature-card copy, with slightly tighter padding than the feature cards, filled with the card surface and no border, like the feature cards, using the regular card radius (`--radius-card`) and the standard `--grid-gap` between cards. The heading sits the same distance above the cards as “The new way to WordPress” sits above its carousel: `clamp(32px, 1.25rem + 1.4vw, 48px)`. Each byline has a 40px round avatar beside the name, with the @handle under it. Avatars are in uploads as `review-<name>.webp`, and a reviewer without a real photo gets an initials badge. Quote text is set in `--color-text-muted` so the bright names carry the hierarchy. Only the handle links to the original review; the card itself is not a link and has no hover fill. The handle's ↗ slides in only while the handle itself is hovered or focused, not the card (always shown on touch), and the handle brightens and underlines on hover. Translations are not labeled.

The layout has a maximum width of 1540px with fluid 20–64px side gutters. Headlines and buttons align with the main content edge. Product demos and wallpaper use generously rounded frames. Content sections use open space, fine dividers and short headings. The closing panel keeps its dark artwork in both color schemes. On phones, “Try WordPress Studio” scales to fit on one line, and the buttons stack with at least 16px of space on each side.

On narrow screens the homepage demo layers chat or the terminal in front of the browser preview. Both foreground panels stop at 420px so the browser stays visible on wider phones. Annotation cards hide the marker at 360px and below while keeping the note visible.

The page follows the visitor’s system color scheme. In light mode the ground is warm white with black text and controls. Dark mode uses off-white text, a near-black ground, light grain and white primary controls. The featured installer card uses the matching platform’s wallpaper or illustration. Keep every installer accessible when the device cannot be identified.

Use self-hosted Inter for product copy, Geist Mono for code and Geist Pixel for the developer headings. The type and art inside each illustrated product window belong to that demonstration. Keep captions and surrounding copy in the regular product faces. Browser tabs use the W from the WordPress Studio app icon with transparent corners. Home-screen shortcuts use the full light app icon.

## Editing and interaction

Marketing page headings, copy, FAQs, links and command reference tables are WordPress blocks. The theme’s product components supply the interactive app illustrations, setup actions and installer cards. Header, closing panel and footer are shared template parts. The product header has 16px of top padding; the section below sets its own spacing. The product and Docs footers both have 32px of padding above and below their content. Each page has a real permalink and an excerpt for search and social previews.

The primary navigation links to Agents, Developers, CLI and Docs. Keep navigation and platform-specific download actions usable with a keyboard. Give tabs selected state, use native disclosure controls for FAQs, announce clipboard feedback briefly, and honor reduced motion for animated demos. Primary desktop links select the visitor’s platform. Mobile visitors can browse all available builds.

## Documentation

Docs use Inter and Geist Mono on the same warm white background as the product pages in light mode and the same subtly grained near-black background in dark mode. The sticky Docs header matches the page background and shares the product wordmark and centered navigation. It is 68px tall on wider screens (16px above and below the 36px row) and 56px tall on narrow screens. Set article text at 16px with 1.45 line spacing in a column up to 40rem wide. Use high contrast for the article and page links, with quieter descriptions and navigation group titles. Hovered sidebar links and the current page use the same standard surface color in both schemes, with the highlight fitted to the link label. The highlight changes instantly, without a transition. On narrow screens the sections move into the navigation drawer. Print uses the light palette.

Each article has a title, summary, navigation and previous/next links. Align the Copy page control with the first title line. On phones use the icon with temporary copy feedback and a menu aligned to the right edge. The right rail scrolls long tables of contents independently and keeps a WordPress.com hosting card below the table of contents. The documentation’s own styles, search, blocks and content import live in the `studio-docs` plugin.
