# Bleedr — App Store Connect Submission Kit (v1.0.0)

Copy-pasteable metadata, review notes, privacy disclosures, screenshot mapping, and final launch steps for **Bleedr v1.0.0** (`com.drukhal.bleedr`, **iPhone & iPad**).

---

## 1. App Information & Metadata

| Field | Value | Limit Check |
| :--- | :--- | :--- |
| **App Name** | `Bleedr` | 6 / 30 chars |
| **Subtitle** | `Swipe RSS Reader & AI Taste` | 27 / 30 chars |
| **Bundle ID** | `com.drukhal.bleedr` | — |
| **SKU** | `bleedr-ios-001` | — |
| **Version** | `1.0.0` (Build `4`) | Matches `app.json` & Xcode |
| **Primary Category** | `News` | — |
| **Secondary Category** | `Productivity` | — |
| **Target Devices** | iPhone & iPad (`TARGETED_DEVICE_FAMILY = "1,2"`, `supportsTablet: true`) | Native iPad 2-pane split view, 2-column grids, Split View / Stage Manager multitasking |
| **Minimum iOS Version** | `17.4` | Matches Xcode target |
| **Price** | Free (with optional `$1.99` non-consumable IAP) | — |
| **Privacy Policy URL** | `https://bleedr.drukhal.dev/privacy` | Live (HTTP 200) |
| **Support URL** | `https://bleedr.drukhal.dev/support` | Live (HTTP 200) |
| **Marketing URL** | `https://bleedr.drukhal.dev` | Live (HTTP 200) |
| **Support Email** | `bleedr-support@drukhal.dev` | Cloudflare Email Routing → verified inbox |

### Promotional Text (164 / 170 chars)

```text
Triage RSS, Atom, and OPDS feeds at thumb speed. Save keepers anywhere, track real ≥25% reads, and connect your reading taste to Claude, ChatGPT, or Cursor via MCP.
```

### Keywords (98 / 100 chars)

```text
rss,atom,opds,opml,miniflux,freshrss,karakeep,readeck,linkwarden,reader,mcp,ai,feeds,news,bookmark
```

### Description

```text
Triage your RSS stack at thumb speed.

Bleedr is a native, gesture-driven RSS reader built for getting through unread feeds fast—and turning what you actually read, skip, and save into a clean taste profile your AI agents can query.

SWIPE THROUGH YOUR FEEDS
• Swipe left to skip and mark read
• Swipe right to save to your read-it-later inbox
• Swipe up or tap to open the distraction-free native Reader View
• Velocity-aware card physics, haptic feedback, and one-tap Undo

HONEST READING SIGNALS
Opening an article does not count as reading it. Bleedr measures active reading progress (paused automatically in the background) and only counts a verified read once you reach at least 25%. Skips, skims, reads, and saves are tracked separately and deduplicated per article.

WORKS WITH 9 FEED SOURCES
• Miniflux
• FreshRSS (Google Reader API)
• Feedbin
• Feedly
• BazQux
• The Old Reader
• Nextcloud News
• Tiny Tiny RSS
• Local RSS 2.0 / Atom / OPDS 1.2 feeds (with OPML import)

SAVE ANYWHERE (8 TARGETS)
• Karakeep
• Readwise
• Raindrop
• Wallabag
• Readeck
• Linkwarden
• Miniflux Integrations
• Native iOS Share Sheet

DISTRACTION-FREE READER VIEW
• Adjustable typography (Aa− / Aa+) and Serif / Sans toggle
• Live reading progress bar with ≥25% read threshold
• Code blocks, blockquotes, and Fetch Full content support
• Open in Safari or share directly

FREE CORE & SELF-HOSTED MCP
Reading, swiping, all 9 feed sources, all 8 save targets, local OPDS/OPML, on-device Insights, self-hosted MCP auto-sync & webhooks, and the Classic app icon are 100% free with no account required.

BLEEDR AI ($1.99 ONE-TIME PURCHASE)
Pay once (no subscription) to unlock:
• 24/7 managed Bleedr Cloud MCP — a personal HTTPS MCP URL at bleedr.drukhal.dev for Claude, ChatGPT, Cursor, and Antigravity with no server to maintain
• Markdown & JSONL taste profile exports for AI agents or DuckDB
• Alternate app icons: Editorial (light) and Bleeding (crimson) alongside Classic
```

---

## 2. In-App Purchase (`bleedr.pro.mcp`)

Create under **App Store Connect → Monetization → In-App Purchases → Non-Consumable**:

| Field | Value |
| :--- | :--- |
| **Type** | Non-Consumable |
| **Product ID** | `bleedr.pro.mcp` |
| **Reference Name** | `Bleedr AI MCP Unlock` |
| **Price Tier** | `$1.99 USD` |
| **Display Name** | `Bleedr AI — MCP Taste Server` |
| **Description** | `Unlock Cloud MCP, taste exports & alternate app icons.` |
| **Review Screenshot** | `screenshots/iap-review-paywall.png` (`1320 × 2868`, RGB PNG, no alpha) |

> **Important:** For a first-time IAP, attach `bleedr.pro.mcp` to version `1.0.0` under **In-App Purchases and Subscriptions** before clicking **Add for Review**.

---

## 3. Screenshots (6.9" iPhone — `1320 × 2868`, Opaque RGB PNG, No Alpha)

All screenshots live in `screenshots/` (gitignored so they stay on disk without bloating git history) and have been verified as `1320 × 2868`, `8-bit/color RGB`, `hasAlpha: no`.

Because v1.0.0 Build `4` is universal (**iPhone & iPad**), also upload an **iPad Pro 13" (M4)** screenshot set (`2064 × 2752` portrait or `2752 × 2064` landscape, opaque RGB PNG, no alpha):

| Upload Slot | File | Shows |
| :--- | :--- | :--- |
| **iPad 13" #1** | `screenshots/ipad-13-01-split.png` | 2-pane Deck + Live Inline Reader split (`DEMO` stack) in landscape |
| **iPad 13" #2** | `screenshots/ipad-13-02-reader.png` | Full-screen distraction-free Reader View (`680pt` reading measure) |
| **iPad 13" #3** | `screenshots/ipad-13-03-insights.png` | 2-column Insights KPI grid, AI Agent Taste Profile & Feed Affinity |
| **iPad 13" #4** | `screenshots/ipad-13-04-settings.png` | 2-column grouped Settings cards |

| Upload Slot | File | Shows |
| :--- | :--- | :--- |
| **iPhone 6.9" #1** | `screenshots/iphone-6.9-01-deck.png` | Swipeable RSS deck (`DEMO` stack) with tags, directional hints, and action dock |
| **iPhone 6.9" #2** | `screenshots/iphone-6.9-02-reader.png` | Native Serif Reader View with `Aa−`/`Aa+`, `3%` read progress bar, blockquote, code block |
| **iPhone 6.9" #3** | `screenshots/iphone-6.9-03-insights.png` | On-device Insights KPI grid & AI Agent Taste Profile export card |
| **iPhone 6.9" #4** | `screenshots/iphone-6.9-04-settings.png` | Feed Source (`Miniflux`) & Save For Later (`Karakeep`) configuration |
| **IAP Review Screenshot** | `screenshots/iap-review-paywall.png` | Bleedr AI Paywall Sheet (`$1.99`, 4 feature rows, `Restore Purchases`, billing disclosure) |

---

## 4. App Privacy ("Nutrition Label")

- **Does your app use tracking?** **No** (`NSPrivacyTracking = false` in `PrivacyInfo.xcprivacy`).
- **Self-Hosted / Local-Only mode:** Bleedr does not collect or send reading data to the developer; requests go strictly to the user's configured RSS, read-it-later, and MCP servers.
- **Optional Managed Bleedr Cloud MCP mode (after `$1.99` IAP opt-in):**
  - Reading events and article/feed metadata (action, signal weight, feed title, article title/URL, tags, read percentage) are stored in Cloudflare D1 keyed by Apple's pseudonymous `originalTransactionId` — no name, email, or advertising identifiers.
  - **Recommended App Store Connect disclosure:**
    - **Product Interaction / Other Usage Data** & **Browsing/Reading Metadata (URLs/titles of swiped articles)** — *App Functionality*, **Not Linked to You** (no account/email/IDFA; tied only to an opaque transaction hash), **Not Used for Tracking**.
    - Or, if you want to be extra conservative regarding `originalTransactionId` tying events to a purchaser, declare **Linked to You** (still **Not Used for Tracking**).

---

## 5. Age Rating & Export Compliance

- **Export Compliance:** `ITSAppUsesNonExemptEncryption = false` is already set in both `app.json` and `ios/Bleedr/Info.plist` (standard HTTPS/TLS only). Answer **No** to non-exempt encryption.
- **Age Rating:**
  - All violence/mature/gambling items: **None**.
  - **Unrestricted Web Access:** Answer **Yes** (or **Infrequent/Mild** depending on the current App Store Connect questionnaire wording), because users can subscribe to arbitrary public RSS/Atom/OPDS URLs and open linked articles in Safari.
  - Result will typically be **17+** (or **18+** under the updated age rating tiers) — answering accurately prevents a Metadata Rejection.

---

## 6. App Review Notes (Copy-Paste Ready)

```text
Thank you for reviewing Bleedr!

Testing Without Credentials:
Bleedr works immediately with zero account or server login:
1. On first launch, tap "Try Demo Stack" to explore 5 built-in sample articles (swipe left to skip, swipe right to save, swipe up or tap to open the Reader View).
2. You can also add any public RSS/Atom/OPDS feed in Settings -> Feed Source -> Local RSS / Atom / OPDS.

In-App Purchase (bleedr.pro.mcp — $1.99 One-Time Non-Consumable):
- Core reading, all 9 feed sources, all 8 save targets, on-device Insights, self-hosted MCP auto-sync/webhooks, and the Classic app icon are 100% free.
- Bleedr AI ($1.99 one-time) unlocks:
  1. Managed 24/7 Bleedr Cloud MCP (HTTPS MCP URL at bleedr.drukhal.dev provisioned via StoreKit 2 JWS verification)
  2. Markdown & JSONL taste profile exports
  3. Alternate app icons (Editorial and Bleeding)
- Where to find the Paywall & Restore Purchases:
  - Settings -> Bleedr AI -> "Unlock Bleedr AI · $1.99" (also shows "Restore Purchases" directly in Settings)
  - Insights -> "Unlock Markdown" / "Unlock JSONL" / "Unlock"
  - The Paywall Sheet includes a visible "Restore Purchases" button (Guideline 3.1.1).

Network & ATS Justification (NSAllowsArbitraryLoads & NSLocalNetworkUsageDescription):
Bleedr is a bring-your-own-server RSS reader. Users connect to arbitrary public RSS feeds and self-hosted LAN/Tailscale instances (Miniflux, FreshRSS, Karakeep, Readeck, Linkwarden, Wallabag, Nextcloud News, Tiny Tiny RSS, and self-hosted MCP servers), which frequently run over plain HTTP on private networks or custom domains.

Device Support:
v1.0.0 targets iPhone (iPhone-only; runs in compatibility mode on iPad).

Support Contact: bleedr-support@drukhal.dev
```

---

## 7. Final Manual Launch Checklist

1. **Apple Developer Portal / Agreements:**
   - Confirm **Paid Applications Agreement** (Tax & Banking) is **Active** in App Store Connect.
   - Confirm App ID `com.drukhal.bleedr` has **In-App Purchase** capability enabled.
2. **App Store Connect Setup:**
   - Create app record for `com.drukhal.bleedr` and paste Sections 1–5 above.
   - Create Non-Consumable IAP `bleedr.pro.mcp` (Section 2) and upload `screenshots/iap-review-paywall.png`.
   - Upload the 4 iPhone 6.9" screenshots (Section 3).
3. **Create Signed Archive in Xcode:**
   - Open `ios/Bleedr.xcworkspace` in Xcode.
   - In **Xcode → Settings → Accounts**, sign in and ensure an **Apple Distribution** certificate is generated (Automatic Signing under **Bleedr target → Signing & Capabilities**, Team `7JMGXTD37C`, **In-App Purchase** capability added).
   - Confirm **Product → Scheme → Edit Scheme → Run → Options → StoreKit Configuration** is set to **None** (it already is in `Bleedr.xcscheme`) and destination is **Any iOS Device (arm64)**.
   - Click **Product → Archive**, then **Distribute App → App Store Connect → Upload**.
4. **TestFlight Sandbox Smoke Test (on a real iPhone):**
   - Install build `1.0.0 (1)` via TestFlight.
   - Purchase `bleedr.pro.mcp` (Sandbox is free) → verify `POST https://bleedr.drukhal.dev/v1/provision` succeeds and returns a personal HTTPS MCP URL.
   - Verify **Rotate MCP Link**, **Restore Purchases**, **Markdown/JSONL export**, and switching to **Editorial** / **Bleeding** alternate app icons.
   - Test **Try Demo Stack** + adding a public RSS feed on a fresh install.
5. **Submit for Review:**
   - Select the tested TestFlight build on version `1.0.0`, attach `bleedr.pro.mcp` under **In-App Purchases and Subscriptions**, paste Section 6 into **App Review Notes**, and click **Add for Review → Submit to App Review**.
