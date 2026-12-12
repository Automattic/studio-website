---
name: WordPress Studio
description: Build WordPress sites with AI on your computer.
colors:
  background: "#FDFCFC"
  surface: "#F1F0EE"
  text: "#000000"
  muted: "#777169"
  muted-on-surface: "#726C64"
  dark-background: "#0E0E0E"
  dark-surface: "#232323"
  dark-text: "#EBEBEB"
  dark-muted: "#848484"
  dark-muted-on-surface: "#8A8A8A"
typography:
  body:
    fontFamily: Inter
    fontSize: 1rem
    lineHeight: 1.55
  display:
    fontFamily: Inter
    fontWeight: 400
    letterSpacing: -0.04em
  code:
    fontFamily: Geist Mono
---

# WordPress Studio

## Global Styles

The theme’s `theme.json` defines the Studio light and dark color palettes, font families, type scale and spacing presets. It also defines shared line heights, layout dimensions, fluid spacing and radii under `settings.custom.studio`. Product and docs styles use the generated WordPress properties. Developers and CLI use the Geist Mono and Geist Pixel font presets, the `studio-mono-display` size preset, and the mono typography settings for mobile display size, tracking and line height. CSS selects the system color scheme, keeps the closing artwork on the dark palette and sets the colors within each product demo. Docs use their own muted copy colors for article contrast and use the light palette in print.

## Product pages

The homepage introduces WordPress Studio with a two-line headline and a download action underneath. Phones offer a copyable download link alongside the installer list. Desktop and CLI tabs above the frame show the same site in two animated walkthroughs. One playback control pauses either view. With reduced motion, wait for the visitor to press Play. The Agents page demonstrates what an external coding agent can do. Developers and CLI pair a pixel display face with monospaced commands. Download gives each supported desktop platform a card. Start and the download confirmation link people into the app and the documentation.

The unlisted Cloud plans at `/cloud/` use their own header, footer, Instrument Sans typography and billing controls.

“Make changes on your terms.” pairs four disclosures with examples from the same site. Each opens a single illustration beside the copy. Start with the flag and saved checkpoints visible. Keep sample actions inside the page and link to the relevant documentation from each example.

The layout has a maximum width of 1540px with fluid 20–64px side gutters. Headlines and buttons align with the main content edge. Product demos and wallpaper use generously rounded frames. Content sections use open space, fine dividers and short headings. The closing panel keeps its dark artwork in both color schemes. On phones, “Try WordPress Studio” scales to fit on one line, and the buttons stack with at least 16px of space on each side.

On narrow screens the homepage layers the chat or terminal over the site preview and places each feature illustration directly below its description. Keep the tabs and playback control outside the frame.

The page follows the visitor’s system color scheme. In light mode the ground is warm white with black text and controls. Dark mode uses off-white text, a near-black ground, light grain and white primary controls. The featured installer card uses the matching platform’s wallpaper or illustration. Keep every installer accessible when the device cannot be identified.

Use self-hosted Inter for product copy, Geist Mono for code and Geist Pixel for the developer headings. The standard body size (`studio-body`) is 1rem (16px at the default browser setting) at every viewport width, with a line height of 1.55. Developers and CLI use the mono line-height settings. The type and art inside each illustrated product window belong to that demonstration. Keep captions and surrounding copy in the regular product faces. Browser tabs use the W from the WordPress Studio app icon with transparent corners. Home-screen shortcuts use the full light app icon.

## Editing and interaction

Marketing page headings, copy, FAQs, links and command reference tables are WordPress blocks. The theme’s product components supply the interactive app illustrations, setup actions and installer cards. Header, closing panel and footer are shared template parts. The product header has 16px of top padding; the section below sets its own spacing. The product and Docs footers both have 32px of padding above and below their content. Each page has a real permalink and an excerpt for search and social previews.

The primary navigation links to Agents, Developers, CLI and Docs. Keep navigation and platform-specific download actions usable with a keyboard. Give tabs selected state, use native disclosure controls for FAQs, announce clipboard feedback briefly, and honor reduced motion for animated demos. The homepage hero downloads the detected installer. When the installer is uncertain, including on mobile, the hero links to the installer choices.

On phones, place the installer cards directly after the Download heading and its description. The agent setup and release links sit above the cards on wider screens. The wordmark and Download share the first header row, with navigation in the second row. Add the 8px spacing preset above the hero on phones.

## Documentation

Docs use Inter and Geist Mono on the same warm white background as the product pages in light mode and the same subtly grained near-black background in dark mode. The sticky Docs header matches the page background and shares the product wordmark and centered navigation. It is 68px tall on wider screens (16px above and below the 36px row) and 56px tall on narrow screens. Article text and summaries use the shared body size of 1rem and line height of 1.55 in a column up to 40rem wide. Docs headings use Inter and the product type scale: the regular-weight article title matches the main site's display heading (26px on phones, up to 40px on wide screens), while in-article headings use smaller product sizes at semibold weight for easier scanning. Use high contrast for the article and page links, with quieter descriptions and navigation group titles. Hovered sidebar links and the current page use the same standard surface color in both schemes, with the highlight fitted to the link label. The highlight changes instantly, without a transition. On narrow screens the sections move into the navigation drawer. Print uses the light palette.

Each article has a title, summary, navigation and previous/next links. The GitHub edit link and update date are vertically centered between the article metadata and pagination dividers. Align the Copy page control with the first title line. The dropdown gives Copy page and View as Markdown short descriptions; View as Markdown shows an outward arrow and opens the plain-text page in a new tab. On phones use the icon with temporary copy feedback and a menu aligned to the right edge. The right rail scrolls long tables of contents independently. “On this page” links stay on one line and truncate with an ellipsis when needed without changing the link text. In the desktop rail, a muted vertical guide runs alongside the links, starting flush with the first link’s active marker. A brighter segment marks the current section as the reader scrolls. Subsections stay indented. The documentation’s own styles, search, blocks and content import live in the `studio-docs` plugin.

Keep commands on a single line with horizontal scrolling and keyboard focus. Use the muted-on-surface color for syntax comments on the code surface. Search has a Close button, with the keyboard shortcut legend shown for fine pointers.
