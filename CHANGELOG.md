# Changelog

All notable changes to Bleedr (iOS/iPadOS app, Blood source, Cloudflare Worker MCP, and self-hosted collector) are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), with SemVer lockstep versioning across the app and MCP server (`1.0.x` patch bumps during TestFlight pre-launch, with monotonically increasing iOS build numbers).

## [1.0.13] - 2027-01-01 (Build 23)

### Changed
- **Performance Optimizations:** Precomputes deck card metadata (`cached_hero`, `cached_excerpt`, `cached_words`, `cached_date`) and short-circuits `decode_entities` when no `&` is present; caches parsed reader/inline article blocks and stops reading-progress timers once an article reaches 100%; caches Discover/Insights analytics snapshots with indexed subscribed-feed lookups; and batches Cloudflare Worker D1 event and suggestion writes into single `db.batch()` calls.

## [1.0.12] - 2027-01-01 (Build 22)

### Fixed
- **Fetch Full Direct-HTML Fallback & Text-Loss Guard:** When tapping **Fetch Full** on a Miniflux entry, if Miniflux's readability scraper fails or returns a degraded sidebar/stub (<80% of an existing ≥40-word article, as happened on `interconnected.org`), Bleedr now falls back to direct origin HTML extraction (which strips `<aside>` sidebars and targets `<article>`). If even the direct fetch is shorter than 80% of what's already loaded, Bleedr preserves the existing article text and shows *"Already showing full article"*.

## [1.0.11] - 2027-01-01 (Build 21)

### Fixed
- **404 Media / Ghost Lazy Images & Ad Chrome:** Prefers `data-src`/`data-srcset` over gray placeholder `src` URLs (such as `img-placeholder-md.jpg`), strips Ghost/404 Media ad slots (`Advertisement • Go ad free`, `ad-leaderboard`, `outpost-pub-container`, `kg-signup-card`) and standalone ad labels, decodes full UTF-8 hex/decimal HTML entities (`&#x2019;`, `&#xa0;`, etc.), and prevents **Pull Full Articles by Default** from replacing already-full (≥200-word) RSS articles unless the scrape adds at least 35% more text.

## [1.0.10] - 2027-01-01 (Build 20)

### Fixed
- **Digest Feeds & Auto-Fetch Guard:** Skips automatic **Pull Full Articles by Default** fetches on bare root-homepage URLs (such as `https://www.stereogum.com` or `https://kottke.org/`) so self-hosted daily digests stay intact instead of being replaced with scraped site homepages, while keeping manual **Fetch Full** working. Extended the shorter-scrape auto-fetch safeguard to Miniflux entries as well.
- **Tables & `<details>` Parsing:** Separates HTML table cells (`<td>`/`<th>`) cleanly with `" · "` (bolding `<th>`, without leading separators after thumbnail image cells) and treats `<details>`/`<summary>` as block boundaries.

## [1.0.9] - 2026-12-29 (Build 19)

### Fixed
- **Substack & Newsletter Formatting:** Preserves `<br>` line breaks and `<br><br>` paragraph breaks (with tight line spacing on iOS), renders inline `<strong>`/`<b>`, `<em>`/`<i>`, and `<code>` styles in both native iOS Reader and non-iOS views, turns `***`/`---`/`___` text dividers into horizontal rules, keeps nested `<p>` tags inside `<blockquote>` and `<li>` as quotes/bullets, italicizes `<figcaption>` captions, targets Substack's `body markup` / `available-content` containers during full-article extraction, and strips standalone Substack Subscribe widgets, buttons, and UFI chrome without dropping normal sentences or outbound links.

## [1.0.8] - 2026-12-29 (Build 18)

### Fixed
- **Image Extraction & Fetching:** Unwraps Miniflux `/proxy/<digest>/<base64url>` image URLs (with `X-Auth-Token` fallback for non-decodable proxy paths), upgrades `http://` images to `https://` from `srcset` (fixing posts like Austin Kleon's *"Michael Crichton, psychology, and AI"*), supports lazy-loaded `data-src` / `data-lazy-src` / `data-original` / `<picture><source srcset>` images, extracts RSS `<media:thumbnail>` / `<media:content>` / `<enclosure>` and Miniflux `Entry.enclosures` images, avoids false-positive `pixel`/`tracker` filtering while blocking real 1×1 trackers, encodes spaces in URLs, and sends browser `User-Agent`, `Accept`, and same-site `Referer` headers on remote image requests.

## [1.0.7] - 2026-12-29 (Build 17)

### Fixed
- **Native Text Selection in Reader:** Replaced static paragraph views on iOS with a native `UITextView`-backed `BleedrStore.SelectableText` component supporting full drag-handle selection, Copy, Look Up, Translate, Share, cross-paragraph selection across headings/paragraphs/bullets, and native inline link tapping (without 1s reading-timer ticks clearing active selections). Added `selectable` support on Android/Web.

## [1.0.6] - 2026-12-29 (Build 16)

### Changed
- **True Inline Clickable Links:** Reader links are now directly tappable inline inside paragraphs, headings, quotes, and lists via native `VirtualText` touch handling — removed the extra link pill rows beneath each block.

## [1.0.5] - 2026-12-29 (Build 15)

### Added
- **Preserved Article Links:** Reader keeps inline `<a href>` links styled and underlined inside paragraphs, quotes, headings, and lists — resolving relative URLs — with compact tappable link chips beneath each block to open destinations in Safari.
- **Pull Full Articles by Default:** Added a **Pull Full Articles by Default** toggle in **Settings → Reader Typography** and extended manual/auto **Fetch Full** to work across all 9 feed sources (using Miniflux's scraper or direct HTML article extraction for non-Miniflux feeds).

### Changed
- **Subtler Hemo Mode:** Kept the crimson-tinted palette, warm rose paper, droplet icon accents, and `HEMO` badge while restoring clear, standard labels across all tabs, swipe hints, buttons, feed tiers, and sections so everything stays instantly readable.

### Fixed
- **Card Header Overflows:** Applied `flex: 1.0, shrink: 1.0` single-line truncation to card titles and `shrink: 0.0` to right-hand action clusters across Discover (`My Feeds` button), Insights, Feed Manager, Settings, Changelog, and Stack cards so buttons never spill past card borders.
- **Tab-Bar Scroll Clearance:** Increased bottom scroll padding (`v.env.bottom + 88.0`) on Discover, Insights, and Settings so bottom cards clear the floating tab bar cleanly.

## [1.0.4] - 2026-12-29 (Build 14)

### Fixed
- **Header Button Overflow:** Moved the unread/stretch/hidden subtitle onto its own full-width row below the title & action buttons so the sort pill and refresh button stay cleanly inside the screen bounds even with long status text (such as Hemo Mode's `"8 in vein · 0/20 this draw · 42 older hidden"`).
- **Card Footer Anchoring:** Constrained the card text area with `flex` + `overflow: .Hidden` and tuned excerpt line limits so the swipe hint footer (`← Clot · ↑ Draw Sample · Transfuse →` / `← Skip · ↑ Tap for Reader · Save →`) stays visible and never clips off the bottom of the card.

## [1.0.3] - 2026-12-28 (Build 13)

### Added
- **Hemo Mode:** New toggle in **Settings → Hemo Mode** that swaps to a full blood-themed crimson palette (blush ivory / velvet obsidian + arterial crimson accents) and hematology copy across tabs (`Vein / Donors / Bloodwork / Vitals`), swipe hints (`Clot / Draw Sample / Transfuse`), Mindful Pause (`Apply pressure & clot`), Feed Manager (`Vascular Map`), and Lab Notes.
- **In-App Changelog Sheet:** Tap the version number pill at the bottom of Settings anytime to browse release history (`v1.0.3` back to `v1.0.0`).
- **What's New Splash:** Automatically presents release highlights once per version when upgrading (quietly skipped on fresh installs), with a preview button inside the Changelog sheet.

## [1.0.2] - 2026-12-28 (Build 12)

### Added
- **Pause & Reflect Swipe Limit:** Gentle reflection card after a configurable stretch of swipes (default `20`, presets `10 / 15 / 20 / 30 / 50`) summarizing what you read/saved with `Done for Now` and `Keep Reading (+N)` controls.
- **Freshness Window:** Configurable max post age (default `7` days / 1 week, presets `1d / 3d / 7d / 14d / 30d`) that hides older posts from the stack without marking them read on the server, with one-tap `Show Older Posts` when caught up.
- **High-Signal Rule Break:** Toggleable override (default on) that lets standout high-confidence posts bypass the freshness window and hold the pause nudge, marked with a subtle `High Signal` pill.
- **Confidence Glow:** Subtle unclipped card glow and border tint (emerald for predicted good fit, faint rose for low fit, neutral when cold-start) that scales with taste confidence, toggleable in **Settings → Mindful Reading**.
- **Date Parsing Parity:** Added RFC 2822 (`pubDate`) and Unix timestamp parsing across FreshRSS, Feedly, Nextcloud News, and TT-RSS (`src/mindful.blood`, `src/feeds.blood`, `src/html.blood`).

## [1.0.1] - 2026-12-28 (Build 11)

### Added
- Lockstep version bump and drift-check script (`scripts/bump-version.mjs`) wired to `npm run version:bump` and `npm run version:check` across all 8 version targets (`package.json`, `app.json`, `ios/Bleedr/Info.plist`, `ios/Bleedr.xcodeproj/project.pbxproj`, `cloudflare/package.json`, `cloudflare/src/worker.js`, `collector/server.mjs`, and `src/version.blood`).
- In-app version and build footer in Settings (`src/version.blood`).
- `CHANGELOG.md` and annotated git tag release convention (`vX.Y.Z`), documented in `AGENTS.md`.

## [1.0.0] - 2026-12-28 (Builds 1–10)

### Added
- **iCloud Keychain Credential Sync (Build 10):** End-to-end encrypted cross-device credential sync via Apple iCloud Keychain (`kSecAttrSynchronizable`), keeping device-local UI/notification/typography preferences separate, with timestamp conflict resolution and Settings controls.
- **Taste-Ranked Feed Manager (Build 9):** Manage subscriptions across all 9 feed sources, auto-sorted into 5 taste tiers (`Must Keep`, `Worth Keeping`, `On the Fence`, `Probably Ready to Go`, `New / Few Signals`) with add/remove confirmation.
- **MCP Bearer Auth & Agent Picks Polish (Build 8):** `Authorization: Bearer <token>` parity on `/mcp` alongside `/u/<token>/mcp` with `WWW-Authenticate: Bearer` and log redaction; graceful `404` and early-stage empty state for Agent Picks.
- **Discovery System (Build 7):** `Discover` tab (toggleable to sheet mode), 40-feed curated catalog, keyword tokenization & persisted `TasteMemory`, silent outbound-link citation mining with RSS auto-discovery & Feed Preview Sheet, `For You` sort, Feed Hygiene card, and two-way MCP Agent Picks tools.
- **Mark Read & Adaptive Reading Pace (Build 6):** Explicit `Mark Read` control inside both full and iPad inline readers that records a positive signal and calibrates personal reading speed (`wpm`).
- **Notifications & App Icon Badge (Build 5):** Local new-item queue alerts, unread count app icon badge, and configurable background check intervals.
- **iPad Native Split View & Keyboard Shortcuts (Builds 2–4):** Side-by-side deck and inline reader on iPad, 2-column Insights/Settings layouts, and Magic Keyboard shortcuts.
- **Core Release (Build 1):** Native swipe RSS/OPDS reader built in Blood + Blood Native supporting 9 feed sources, 8 save-for-later targets, StoreKit 2 Bleedr AI unlock, Cloudflare D1 MCP relay, and self-hosted collector.
