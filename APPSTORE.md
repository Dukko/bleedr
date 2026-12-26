# Bleedr App Store & StoreKit 2 Setup

The `appstore` branch gates **MCP auto-sync**, **webhook reporting**, and **Markdown/JSONL taste profile exports** behind a single **\$1.99 non-consumable** StoreKit 2 in-app purchase (`bleedr.pro.mcp`), while keeping the core Miniflux + Karakeep swipe reader and on-device Insights teaser 100% free.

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

## 3. App Review Checklist

- **Guideline 3.1.1 (Restore Purchases):** Visible in both the Paywall Sheet and **Settings → Bleedr AI**.
- **Free Core Value:** Miniflux unread stack, Karakeep swipe-right saves, native Reader View, and on-device Insights preview all work without paying.
- **No Third-Party SDKs:** Implemented directly with Apple **StoreKit 2** (`modules/bleedr-store/ios/BleedrStoreModule.swift`).
- **Privacy Nutrition Label:** **Data Not Collected** (all requests go straight to the user's own self-hosted Miniflux, Karakeep, and MCP servers).
- **ATS Note:** Before App Store submission, narrow `NSAppTransportSecurity` if you prefer HTTPS-only, or explain in App Review notes why users may connect to self-hosted LAN/Tailscale instances.
