# Changelog

All notable changes to Bleedr (iOS/iPadOS app, Blood source, Cloudflare Worker MCP, and self-hosted collector) are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), with SemVer lockstep versioning across the app and MCP server (`1.0.x` patch bumps during TestFlight pre-launch, with monotonically increasing iOS build numbers).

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
