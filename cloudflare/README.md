# Bleedr MCP on Cloudflare Workers + D1

Zero-dependency **Streamable HTTP MCP** server running on Cloudflare Workers with SQLite storage (**D1**).

Supports two modes from the same worker code:

1. **Managed Multi-Tenant Cloud (`PROVISION_SECRET`)** — Buyers of the Bleedr `$1.99` StoreKit 2 IAP send their Apple-signed JWS transaction to `POST /v1/provision`. The worker verifies the X.509 `x5c` certificate chain against the pinned **Apple Root CA - G3** fingerprint, derives a deterministic per-user token, and returns a personal HTTPS MCP URL (`https://<your-host>/u/bdr_.../mcp`) that works 24/7 with Claude, ChatGPT, Cursor, Claude Code, and Antigravity.
2. **Single-Tenant Self-Deploy (`API_TOKEN`)** — Zero Apple / IAP setup required. Set one secret token and connect directly with either `Authorization: Bearer <API_TOKEN>` or `/u/<API_TOKEN>/mcp`.

## Cost Overview

- **Workers Free Tier (`$0/month`):** 100,000 requests/day, 5M D1 rows read/day, 100,000 D1 rows written/day, 5 GB storage. Easily handles the first ~100–1,000 active users.
- **Workers Paid (`$5/month` base):** 10M requests/month, 25B D1 rows read/month, 50M D1 rows written/month, 5 GB storage. No egress fees.

Each user's history is capped at `MAX_EVENTS_PER_USER` (default `2000`) and deduplicated by `client_event_id`.

## Prerequisites

Install Wrangler (`npx wrangler` or `npm i -D wrangler`) and authenticate:

```sh
cd cloudflare
npx wrangler login
```

## Deploy Option A — Managed Multi-Tenant Cloud (App Store IAP)

```sh
# 1. Create the D1 database and copy the returned database_id into wrangler.toml
npx wrangler d1 create bleedr-mcp

# 2. Apply the schema
npm run db:migrate:remote

# 3. Set your HMAC token derivation secret
npx wrangler secret put PROVISION_SECRET

# 4. Deploy
npm run deploy
```

Update `APP_BUNDLE_ID` in `wrangler.toml` to match your App Store bundle identifier (`com.example.bleedr` placeholder by default), and optionally add a custom domain (e.g. `mcp.bleedr.app`) in the Cloudflare dashboard under **Workers → Triggers → Custom Domains**.

### Local Xcode StoreKit Testing

When testing with `storekit/Bleedr.storekit`, Apple emits transactions with `environment: "Xcode"` that are not chained to Apple Root CA - G3. To test against a local dev worker:

```sh
npx wrangler dev --var ALLOW_XCODE_ENV:true
```

Keep `ALLOW_XCODE_ENV = "false"` in production.

## Deploy Option B — Single-Tenant Personal Server (No IAP)

```sh
npx wrangler d1 create bleedr-mcp
npm run db:migrate:remote
npx wrangler secret put API_TOKEN
npm run deploy
```

In Bleedr **Settings → Usage Data Stack → Self-Hosted**, enter:
- **MCP URL:** `https://bleedr-mcp.<your-subdomain>.workers.dev/mcp`
- **Bearer Token:** your `API_TOKEN`

(Or paste `https://bleedr-mcp.<your-subdomain>.workers.dev/u/<API_TOKEN>/mcp` into Claude/Cursor.)

## Endpoints

| Method & Path | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /health` or `/healthz` | Public | Health check & enabled modes |
| `POST /v1/provision` | StoreKit 2 JWS | Verify IAP & return deterministic personal MCP URL |
| `POST /v1/rotate` | StoreKit 2 JWS | Increment `token_version`, revoke old URL, keep events |
| `POST /u/<token>/mcp` (or `/mcp` + Bearer) | Token | Streamable HTTP MCP JSON-RPC 2.0 (4 tools, 2 resources) |
| `POST /u/<token>/events` (or `/events` + Bearer) | Token | Batch event ingest (deduplicated + pruned) |
| `GET /u/<token>/events` (or `/events` + Bearer) | Token | Query recent stored events (`?limit=50`) |
| `GET /u/<token>/profile.md` (or `/profile.md` + Bearer) | Token | Live Markdown reading taste profile |

## Run Tests

```sh
npm test
```
