// Public landing, privacy policy, and support HTML pages for App Store Connect.
// Zero external JS/CSS dependencies; respects system light/dark appearance.

function layout(title, bodyHtml) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} — Bleedr</title>
  <style>
    :root {
      --bg: #f7f5f0;
      --card: #ffffff;
      --ink: #18181b;
      --muted: #6b7280;
      --line: #e5e2da;
      --accent: #dc2626;
      --accent-soft: rgba(220, 38, 38, 0.10);
      --link: #4f46e5;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0e0f12;
        --card: #181a20;
        --ink: #f4f4f5;
        --muted: #9ca3af;
        --line: #2a2d36;
        --accent: #f87171;
        --accent-soft: rgba(248, 113, 113, 0.14);
        --link: #818cf8;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--ink);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    main {
      max-width: 720px;
      margin: 0 auto;
      padding: 48px 20px 64px;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 32px;
      padding-bottom: 16px;
      border-bottom: 1px solid var(--line);
    }
    .brand {
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: var(--ink);
      text-decoration: none;
    }
    nav { display: flex; gap: 18px; font-size: 14px; font-weight: 600; }
    nav a { color: var(--muted); text-decoration: none; }
    nav a:hover { color: var(--ink); }
    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--accent);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin-bottom: 12px;
    }
    h1 {
      font-family: ui-serif, Georgia, Cambria, "Times New Roman", serif;
      font-size: 34px;
      line-height: 1.15;
      margin: 0 0 12px;
      letter-spacing: -0.02em;
    }
    h2 {
      font-size: 18px;
      margin: 28px 0 8px;
      letter-spacing: -0.01em;
    }
    p, li { color: var(--ink); font-size: 15px; }
    .lead { color: var(--muted); font-size: 17px; margin: 0 0 24px; }
    .card {
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: 18px;
      padding: 22px 24px;
      margin: 18px 0;
    }
    ul { padding-left: 20px; margin: 8px 0; }
    li { margin: 6px 0; }
    a { color: var(--link); }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px;
      background: var(--bg);
      border: 1px solid var(--line);
      border-radius: 6px;
      padding: 2px 6px;
    }
    footer {
      margin-top: 40px;
      padding-top: 16px;
      border-top: 1px solid var(--line);
      font-size: 13px;
      color: var(--muted);
    }
  </style>
</head>
<body>
  <main>
    <header>
      <a class="brand" href="/">Bleedr</a>
      <nav>
        <a href="/">Home</a>
        <a href="/privacy">Privacy</a>
        <a href="/support">Support</a>
        <a href="https://github.com/Dukko/bleedr">GitHub</a>
      </nav>
    </header>
    ${bodyHtml}
    <footer>
      Bleedr — Swipe-first RSS &amp; OPDS reader with optional AI taste MCP server.
    </footer>
  </main>
</body>
</html>`
}

export function landingHtml() {
  return layout(
    'Swipe RSS Reader & AI Taste MCP',
    `<span class="badge">iOS Native</span>
    <h1>Triage your RSS feeds at swipe speed.</h1>
    <p class="lead">Swipe left to skip, swipe right to save for later, tap or swipe up to read in a calm native Reader View. Connect almost any commercial, self-hosted, or local OPDS feed.</p>
    <div class="card">
      <h2>Supported Feed Sources</h2>
      <ul>
        <li><strong>Commercial Hosted:</strong> Feedbin, Feedly, BazQux Reader, The Old Reader</li>
        <li><strong>Self-Hosted:</strong> Miniflux, FreshRSS (Google Reader API), Nextcloud News, Tiny Tiny RSS</li>
        <li><strong>No Server Needed:</strong> Direct RSS 2.0, Atom, OPDS 1.2, and OPML import</li>
      </ul>
    </div>
    <div class="card">
      <h2>Save For Later (Swipe Right)</h2>
      <ul>
        <li><strong>Commercial Hosted:</strong> Readwise Reader, Raindrop.io</li>
        <li><strong>Self-Hosted:</strong> Karakeep, Wallabag, Readeck, Linkwarden, Miniflux Integrations</li>
        <li><strong>No Server Needed:</strong> Native iOS Share Sheet</li>
      </ul>
    </div>
    <div class="card">
      <h2>Bleedr AI · Cloud MCP</h2>
      <p>With the optional one-time <strong>Bleedr AI</strong> unlock, Bleedr provisions a private Streamable HTTP MCP endpoint for your reading taste profile (<code>skip</code>, verified <code>&ge;25% read</code>, <code>save</code>, and <code>read_and_save</code>) that works with Claude, ChatGPT, Cursor, Claude Code, and Antigravity — or point straight at your own self-hosted MCP server.</p>
      <p><a href="/privacy">Privacy Policy</a> &middot; <a href="/support">Support</a> &middot; <a href="https://github.com/Dukko/bleedr">Open-source server &amp; docs</a></p>
    </div>`
  )
}

export function privacyHtml() {
  return layout(
    'Privacy Policy',
    `<span class="badge">Last updated: December 2026</span>
    <h1>Privacy Policy</h1>
    <p class="lead">Bleedr is designed to keep your reading private. There are no ads, no third-party analytics SDKs, no tracking pixels, and no user accounts.</p>
    <div class="card">
      <h2>1. Feed &amp; Bookmark Credentials</h2>
      <p>URLs, usernames, passwords, and API tokens for your feed sources (Miniflux, FreshRSS, Feedbin, Feedly, BazQux, The Old Reader, Nextcloud News, TT-RSS) and save-for-later services (Karakeep, Readwise, Raindrop, Wallabag, Readeck, Linkwarden) are stored locally on your device and sent directly to the service you configure. They are never sent to Bleedr Cloud.</p>
    </div>
    <div class="card">
      <h2>2. On-Device Core Features</h2>
      <p>Using Bleedr with Local RSS/Atom/OPDS feeds, Demo Mode, or any self-hosted server sends zero data to our servers. Your reading insights stay strictly on your device unless you explicitly enable MCP syncing.</p>
    </div>
    <div class="card">
      <h2>3. Optional Bleedr Cloud MCP</h2>
      <p>If you purchase the optional <strong>Bleedr AI</strong> unlock and choose <strong>Bleedr Cloud</strong> mode:</p>
      <ul>
        <li><strong>Identity:</strong> We verify your Apple-signed StoreKit 2 transaction receipt and derive a private URL keyed solely by Apple's anonymous <code>originalTransactionId</code>. We never collect your name, email, or Apple Account.</li>
        <li><strong>Data stored:</strong> Your reading-taste signal events (article title, URL, domain, feed title, tags, action type, read percentage, dwell time, and timestamp) are stored in an isolated per-user database on Cloudflare D1.</li>
        <li><strong>Retention &amp; cap:</strong> History is automatically pruned to the most recent <code>2,000</code> events per user.</li>
        <li><strong>Security &amp; rotation:</strong> Only a SHA-256 hash of your secret URL token is stored. You can rotate your secret MCP URL anytime in <strong>Settings &rarr; Bleedr Cloud &rarr; Rotate Secret Link</strong>, which immediately invalidates the old URL.</li>
        <li><strong>Self-hosted alternative:</strong> You can switch to <strong>Self-Hosted</strong> mode anytime and run your own copy of the open-source Bleedr MCP server.</li>
      </ul>
    </div>
    <div class="card">
      <h2>4. Data Deletion &amp; Contact</h2>
      <p>You can clear local reading history anytime in <strong>Insights &rarr; Clear</strong>. To request deletion of your Bleedr Cloud MCP data, open a request on our <a href="https://github.com/Dukko/bleedr/issues">GitHub Support tracker</a>.</p>
    </div>`
  )
}

export function supportHtml() {
  return layout(
    'Support',
    `<span class="badge">Help &amp; Setup</span>
    <h1>Bleedr Support</h1>
    <p class="lead">Everything you need to connect feeds, set up MCP for your AI agents, and manage purchases.</p>
    <div class="card">
      <h2>Quick Start (No Server Required)</h2>
      <ol>
        <li>Open <strong>Settings &rarr; Feed Source</strong> and select <strong>Local / OPDS</strong>.</li>
        <li>Tap <strong>Add Starter OPDS &amp; RSS Feeds</strong>, add any RSS/Atom/OPDS URL, or paste OPML XML.</li>
        <li>Tap <strong>Save &amp; Load Stack</strong> to start swiping immediately.</li>
      </ol>
      <p>You can also try the built-in <strong>Open Demo Stack</strong> button at the bottom of Settings (demo swipes are never logged to your taste profile).</p>
    </div>
    <div class="card">
      <h2>Connecting Bleedr Cloud MCP</h2>
      <ol>
        <li>Unlock <strong>Bleedr AI</strong> once via the App Store (or tap <strong>Restore Purchases</strong> on a new device).</li>
        <li>In <strong>Settings &rarr; Usage Data Stack &rarr; Bleedr Cloud</strong>, tap <strong>Copy MCP URL</strong> (for claude.ai or ChatGPT Connectors) or <strong>Copy JSON</strong> (for Claude Desktop, Cursor, Claude Code, or Antigravity).</li>
        <li>If your URL is ever leaked, tap <strong>Rotate Secret Link</strong> — the old URL stops working immediately while your reading history stays intact.</li>
      </ol>
    </div>
    <div class="card">
      <h2>Self-Hosted &amp; Troubleshooting</h2>
      <ul>
        <li><strong>Google Reader API (FreshRSS):</strong> Enable API access in FreshRSS and set a separate API password under <em>Profile &rarr; API Password</em>.</li>
        <li><strong>Tiny Tiny RSS:</strong> Enable external API access in TT-RSS <em>Preferences</em>.</li>
        <li><strong>Wallabag:</strong> Create an OAuth2 client in <em>API Clients Management</em> and enter the Client ID, Client Secret, username, and password.</li>
        <li><strong>Restore Purchases:</strong> Available in both the Paywall Sheet and <strong>Settings &rarr; Bleedr AI</strong>.</li>
      </ul>
      <p>Found a bug or need help? Open an issue at <a href="https://github.com/Dukko/bleedr/issues">github.com/Dukko/bleedr/issues</a>.</p>
    </div>`
  )
}
