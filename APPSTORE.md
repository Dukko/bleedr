# Bleedr App Store & StoreKit 2 Setup

The `appstore` branch gates **24/7 managed Bleedr Cloud MCP**, **Markdown/JSONL taste profile exports**, and **alternate app icons** (`Editorial` and `Bleeding`) behind a single **\$1.99 non-consumable** StoreKit 2 in-app purchase (`bleedr.pro.mcp`). The core swipe reader, all 9 feed sources, all 8 save targets, local OPDS/OPML, on-device Insights, **self-hosted MCP auto-sync & webhooks**, and the default `Classic` app icon stay 100% free.

## 1. Local Testing in Xcode (No App Store Connect Required)

1. Open `ios/Bleedr.xcworkspace` (or generated workspace) in Xcode.
2. Add `storekit/Bleedr.storekit` to your project (uncheck "Copy items if needed").
3. **Product → Scheme → Edit Scheme… → Run → Options → StoreKit Configuration** → select **`Bleedr.storekit`**.
4. Run on the iOS Simulator or a physical device to test:
   - Localized pricing (`loadProduct`)
   - One-time purchase (`\$1.99`)
   - Cancellation & Ask-to-Buy pending state
   - Restore Purchases (`AppStore.sync()`)
   - Refunds / revocations (via **Debug → StoreKit → Manage Transactions** in Xcode)

## 2. App Store Connect Configuration

1. Create an app record with your unique Bundle ID (update `expo.ios.bundleIdentifier` in `app.json`).
2. Under **Monetization → In-App Purchases**, create a **Non-Consumable** product:
   - **Product ID:** `bleedr.pro.mcp`
   - **Reference Name:** `Bleedr AI MCP Unlock`
   - **Price Tier:** `\$1.99 USD`
   - **Display Name:** `Bleedr AI — MCP Taste Server`
   - **Description:** `Unlock automated MCP server sync, webhook reporting, and Markdown/JSONL taste profile exports for your AI agents.`
3. Attach a screenshot of the Paywall Sheet for App Review.

## 3. Managed Cloud MCP Backend (Cloudflare Workers + D1)

This branch includes a zero-dependency **Cloudflare Workers + D1** backend under `cloudflare/` so buyers can get a personal 24/7 HTTPS MCP URL without self-hosting:

- Verifies Apple's **StoreKit 2 JWS (`x5c` + ES256)** certificate chain against the pinned **Apple Root CA - G3** fingerprint.
- Provisions deterministic per-user endpoints (`POST /v1/provision`) and supports secret link rotation (`POST /v1/rotate`) without losing history.
- Also supports single-tenant `API_TOKEN` mode for 1-click personal deployments.
- Serves public **Landing**, **Privacy Policy**, and **Support** pages at `/`, `/privacy`, and `/support`.

Live production URLs:
- **Cloud MCP Relay:** `https://bleedr.drukhal.dev`
- **Privacy Policy URL:** `https://bleedr.drukhal.dev/privacy`
- **Support URL:** `https://bleedr.drukhal.dev/support`
- **Support Email:** `bleedr-support@drukhal.dev`

See [cloudflare/README.md](cloudflare/README.md) for setup and deployment commands, then update `CLOUD_MCP_BASE_URL` in `src/model.blood` if deploying your own Worker domain.

## 4. App Review Checklist

- **Guideline 3.1.1 (Restore Purchases):** Visible in both the Paywall Sheet and **Settings → Bleedr AI**.
- **Free Core Value:** Miniflux unread stack, Karakeep swipe-right saves, native Reader View, and on-device Insights preview all work without paying.
- **No Third-Party SDKs:** Implemented directly with Apple **StoreKit 2** (`modules/bleedr-store/ios/BleedrStoreModule.swift`).
- **Privacy Nutrition Label:**
  - **Self-Hosted MCP mode:** Data stays strictly on the user's own Miniflux, Karakeep, and MCP servers.
  - **Managed Bleedr Cloud MCP mode:** Reading events & feed metadata are stored in your Cloudflare D1 database keyed by `originalTransactionId` (no email, name, or ad tracking); disclose as **Data Not Linked to You** or **Linked to You** appropriately in App Store Connect based on your privacy policy.
- **ATS Note:** Before App Store submission, narrow `NSAppTransportSecurity` if you prefer HTTPS-only, or explain in App Review notes why users may connect to self-hosted LAN/Tailscale instances.
