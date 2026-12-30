// Public marketing website, privacy policy, and support HTML pages for Bleedr.
// Served directly from Cloudflare Workers with zero external JS dependencies.
//
// Drop-in iOS screenshots:
// Populate these defaults or set Worker env vars SCREENSHOT_BASE_URL (expects
// /screen-deck.png, /screen-reader.png, /screen-insights.png, /screen-settings.png)
// or per-slot SCREENSHOT_DECK_URL / SCREENSHOT_READER_URL /
// SCREENSHOT_INSIGHTS_URL / SCREENSHOT_SETTINGS_URL. When empty (or if an image
// fails to load), each iPhone frame renders a faithful interactive/native UI preview.

export const DEFAULT_SCREENSHOTS = {
  deck: '',
  reader: '',
  insights: '',
  settings: '',
}

const SUPPORT_EMAIL = 'bleedr-support@drukhal.dev'
const GITHUB_URL = 'https://github.com/Dukko/bleedr'
const APP_STORE_URL = 'https://apps.apple.com/us/app/bleedr/id6852475209'
const TESTFLIGHT_MAILTO =
  'mailto:bleedr-support@drukhal.dev?subject=Bleedr%20TestFlight%20Access'

const SAMPLE_ARTICLES = [
  {
    id: 101,
    feed: 'Ink & Switch',
    meta: '8 min · 2h ago',
    title: 'Why Local-First Software Survives Platform Shifts',
    author: 'Martin Kleppmann',
    excerpt:
      'Your reading list should not disappear if a service shuts down. Keeping data local and syncing over open protocols avoids lock-in.',
    tags: ['local-first', 'software', 'architecture'],
    accent: '#FF6B2B',
  },
  {
    id: 102,
    feed: 'Rauno Freiberg',
    meta: '6 min · 4h ago',
    title: 'Designing Gesture Physics That Feel Physical',
    author: 'Rauno Freiberg',
    excerpt:
      'Cards should follow your thumb and respect release velocity. Small spring tweaks make getting through fifty headlines feel effortless.',
    tags: ['interaction', 'ios', 'motion'],
    accent: '#4F46E5',
  },
  {
    id: 103,
    feed: 'Cloudflare Engineering',
    meta: '5 min · 7h ago',
    title: 'Building Zero-Dependency WebCrypto Verifiers',
    author: 'Security Team',
    excerpt:
      'You can parse ASN.1 X.509 chains and verify StoreKit 2 ES256 receipts using plain WebCrypto with no third-party dependencies.',
    tags: ['security', 'crypto', 'edge'],
    accent: '#059669',
  },
  {
    id: 104,
    feed: 'Standard Ebooks',
    meta: '4 min · 1d ago',
    title: 'The Quiet Joy of Personal OPDS Libraries',
    author: 'Alex Cabal',
    excerpt:
      'Open OPDS catalogs work with no accounts or algorithms. Point your reader at a feed URL and start reading.',
    tags: ['opds', 'indieweb', 'reading'],
    accent: '#D97706',
  },
]

function escapeAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function escapeHtml(value) {
  return escapeAttr(value).replace(/'/g, '&#39;')
}

function resolveShotUrl(screenshots, slot) {
  const raw = (screenshots && screenshots[slot]) || DEFAULT_SCREENSHOTS[slot] || ''
  return String(raw).trim()
}

function renderPhoneContent(slot, url, fallbackHtml, alt) {
  const cleanUrl = String(url ?? '').trim()
  if (!cleanUrl) return fallbackHtml
  return `<img class="ios-shot" data-slot="${escapeAttr(slot)}" src="${escapeAttr(cleanUrl)}" alt="${escapeAttr(alt)}" loading="lazy" onerror="this.hidden=true;if(this.nextElementSibling)this.nextElementSibling.hidden=false" /><div class="ios-fallback" hidden>${fallbackHtml}</div>`
}

function brandMarkSvg(size = 28) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <rect width="36" height="36" rx="9" fill="#141720"/>
    <rect x="6.5" y="8" width="17" height="20" rx="4" transform="rotate(-11 15 18)" fill="#262B38" stroke="#454D61" stroke-width="1"/>
    <rect x="10" y="7" width="18.5" height="22" rx="4.2" transform="rotate(6 19.2 18)" fill="#343B4D" stroke="#68738E" stroke-width="1"/>
    <circle cx="15.8" cy="22.8" r="2.1" fill="#FF6B2B"/>
    <path d="M14.6 17.6c3.7 0 6.7 3 6.7 6.7" stroke="#FF6B2B" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M14.6 13.4c6 0 10.9 4.9 10.9 10.9" stroke="#FF824A" stroke-width="2.1" stroke-linecap="round"/>
  </svg>`
}

function appleSvg() {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z"/>
  </svg>`
}

function svgIcon(pathHtml, size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pathHtml}</svg>`
}

const ICONS = {
  undo: svgIcon('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>', 16),
  skip: svgIcon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', 19),
  reader: svgIcon('<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>', 17),
  save: svgIcon('<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>', 18),
  refresh: svgIcon('<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>', 14),
  arrowRight: svgIcon('<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>', 15),
  arrowUpRight: svgIcon('<path d="M7 17 17 7"/><path d="M7 7h10v10"/>', 14),
  arrowLeft: svgIcon('<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>', 13),
  sun: svgIcon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>', 13),
  moon: svgIcon('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>', 13),
  check: svgIcon('<path d="M20 6 9 17l-5-5"/>', 15),
  copy: svgIcon('<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>', 13),
  chevronRight: svgIcon('<path d="m9 18 6-6-6-6"/>', 14),
  wifi: '<svg width="13" height="10" viewBox="0 0 16 12" fill="currentColor" aria-hidden="true"><path d="M8 9.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zm0-3.2c-1.8 0-3.4.7-4.6 1.8l1.2 1.2a4.8 4.8 0 0 1 6.8 0l1.2-1.2A6.5 6.5 0 0 0 8 6zm0-3.2c-2.6 0-5 1-6.8 2.7l1.2 1.2a8 8 0 0 1 11.2 0l1.2-1.2A9.7 9.7 0 0 0 8 2.8z"/></svg>',
  battery: '<svg width="19" height="10" viewBox="0 0 24 12" fill="none" aria-hidden="true"><rect x="1" y="1" width="19" height="10" rx="2.5" stroke="currentColor" stroke-width="1.3" opacity="0.5"/><rect x="3" y="3" width="13.5" height="6" rx="1.2" fill="currentColor"/><rect x="21.5" y="4" width="1.8" height="4" rx="0.8" fill="currentColor" opacity="0.5"/></svg>',
}

function appIconTile(variant) {
  if (variant === 'editorial') {
    return `<svg class="mini-icon" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="#F4EFE6"/>
      <rect x="0.5" y="0.5" width="39" height="39" rx="9.5" stroke="#DDD6C7"/>
      <rect x="9" y="10" width="22" height="20" rx="4" fill="#FFFFFF" stroke="#E0D8C8"/>
      <circle cx="15.5" cy="24.5" r="2.2" fill="#DC2626"/>
      <path d="M13.5 18.8c4.4 0 8 3.6 8 8" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M13.5 14c7 0 12.8 5.8 12.8 12.8" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`
  }
  if (variant === 'bleeding') {
    return `<svg class="mini-icon" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="#180D10"/>
      <rect x="0.5" y="0.5" width="39" height="39" rx="9.5" stroke="#4D1A22"/>
      <circle cx="14.5" cy="25.5" r="2.4" fill="#E11D48"/>
      <path d="M12.5 19.2c4.8 0 8.8 4 8.8 8.8" stroke="#E11D48" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M12.5 13.8c7.8 0 14.2 6.4 14.2 14.2" stroke="#FB7185" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M26.4 27.6c0 1.7-1.1 3.3-1.1 4.1a1.1 1.1 0 1 0 2.2 0c0-.8-1.1-2.4-1.1-4.1z" fill="#E11D48"/>
    </svg>`
  }
  return `<svg class="mini-icon" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <rect width="40" height="40" rx="10" fill="#141720"/>
    <rect x="7" y="9" width="19" height="22" rx="4" transform="rotate(-11 16.5 20)" fill="#262B38" stroke="#454D61"/>
    <rect x="11" y="8" width="20.5" height="24" rx="4.2" transform="rotate(6 21.2 20)" fill="#343B4D" stroke="#68738E"/>
    <circle cx="17.2" cy="25.2" r="2.3" fill="#FF6B2B"/>
    <path d="M16 19.5c4.1 0 7.4 3.3 7.4 7.4" stroke="#FF6B2B" stroke-width="2.3" stroke-linecap="round"/>
    <path d="M16 14.8c6.6 0 12 5.4 12 12" stroke="#FF824A" stroke-width="2.3" stroke-linecap="round"/>
  </svg>`
}

const SHARED_CSS = `
  :root {
    --paper: #f7f5f0;
    --surface: #ffffff;
    --surface-alt: #efece4;
    --ink: #18181b;
    --muted: #5c6370;
    --line: #e5e2da;
    --obsidian: #0e1017;
    --obsidian-surface: #151923;
    --obsidian-line: #262c3b;
    --obsidian-ink: #f4f4f6;
    --obsidian-muted: #9ca3af;
    --orange: #ff6b2b;
    --skip: #dc2626;
    --save: #059669;
    --reader: #4f46e5;
    --amber: #d97706;
    --font-display: "Bricolage Grotesque", -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif;
    --font-serif: "Source Serif 4", ui-serif, Georgia, Cambria, serif;
    --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;

    /* Phone screen theme tokens (defaults to Light Paper, toggles to Obsidian Dark) */
    --ph-paper: #f7f5f0;
    --ph-surface: #ffffff;
    --ph-alt: #efece4;
    --ph-ink: #18181b;
    --ph-muted: #6b7280;
    --ph-line: #e5e2da;
    --ph-skip: #dc2626;
    --ph-save: #059669;
    --ph-reader: #4f46e5;
    --ph-amber: #d97706;
  }

  @media (prefers-color-scheme: dark) {
    :root {
      --paper: #0e0f12;
      --surface: #181a20;
      --surface-alt: #22252d;
      --ink: #f4f4f5;
      --muted: #9ca3af;
      --line: #2a2d36;
      --skip: #f87171;
      --save: #34d399;
      --reader: #818cf8;
      --amber: #fbbf24;
    }
  }

  [data-phone-theme="dark"] {
    --ph-paper: #0e0f12;
    --ph-surface: #181a20;
    --ph-alt: #22252d;
    --ph-ink: #f4f4f5;
    --ph-muted: #9ca3af;
    --ph-line: #2a2d36;
    --ph-skip: #f87171;
    --ph-save: #34d399;
    --ph-reader: #818cf8;
    --ph-amber: #fbbf24;
  }

  *, *::before, *::after { box-sizing: border-box; }
  html {
    scroll-behavior: smooth;
    scrollbar-color: var(--line) transparent;
  }
  ::selection {
    background: rgba(255, 107, 43, 0.24);
    color: var(--ink);
  }
  :focus-visible {
    outline: 2px solid var(--orange);
    outline-offset: 3px;
  }
  body {
    margin: 0;
    font-family: var(--font-display);
    background: var(--paper);
    color: var(--ink);
    line-height: 1.55;
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
    overflow-x: hidden;
  }
  a { color: inherit; }
  button { font-family: inherit; }
  code, pre { font-family: var(--font-mono); }

  .wrap {
    width: 100%;
    max-width: 1240px;
    margin: 0 auto;
    padding-inline: 28px;
  }
  .wrap-narrow {
    width: 100%;
    max-width: 780px;
    margin: 0 auto;
    padding-inline: 24px;
  }

  /* Header */
  .site-header {
    position: sticky;
    top: 0;
    z-index: 40;
    background: color-mix(in srgb, var(--paper) 88%, transparent);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--line);
  }
  .nav-inner {
    height: 68px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }
  .brand-link {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    text-decoration: none;
    font-weight: 800;
    font-size: 20px;
    letter-spacing: -0.03em;
    flex-shrink: 0;
  }
  .nav-links {
    display: flex;
    align-items: center;
    gap: 24px;
    font-size: 14px;
    font-weight: 600;
    color: var(--muted);
  }
  .nav-links a {
    text-decoration: none;
    transition: color 150ms ease;
    white-space: nowrap;
  }
  .nav-links a:hover,
  .nav-links a[aria-current="page"] { color: var(--ink); }

  /* Buttons */
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    height: 48px;
    padding: 0 22px;
    border-radius: 13px;
    font-size: 15px;
    font-weight: 700;
    text-decoration: none;
    border: 1px solid transparent;
    cursor: pointer;
    transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1), background-color 160ms ease, border-color 160ms ease, opacity 160ms ease;
    white-space: nowrap;
  }
  .btn:active { transform: scale(0.97); }
  .btn-primary {
    background: #141720;
    color: #ffffff;
    box-shadow: 0 8px 20px -10px rgba(14, 16, 23, 0.45);
  }
  @media (prefers-color-scheme: dark) {
    .btn-primary { background: #f4f4f6; color: #11131a; }
  }
  .btn-primary:hover { transform: translateY(-1px); opacity: 0.94; }
  .btn-secondary {
    background: var(--surface);
    color: var(--ink);
    border-color: var(--line);
  }
  .btn-secondary:hover { border-color: var(--ink); transform: translateY(-1px); }
  .btn-orange {
    background: var(--orange);
    color: #ffffff;
    box-shadow: 0 12px 28px -12px rgba(255, 107, 43, 0.55);
  }
  .btn-orange:hover { transform: translateY(-1px); filter: brightness(1.06); }
  .btn-ghost-dark {
    background: rgba(255, 255, 255, 0.08);
    color: #f4f4f6;
    border-color: rgba(255, 255, 255, 0.16);
  }
  .btn-ghost-dark:hover { background: rgba(255, 255, 255, 0.14); border-color: rgba(255, 255, 255, 0.32); }
  .text-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    font-weight: 700;
    color: var(--muted);
    text-decoration: none;
    text-underline-offset: 4px;
    transition: color 150ms ease;
  }
  .text-link:hover { color: var(--ink); text-decoration: underline; }

  /* Hero */
  .hero {
    padding: 52px 0 68px;
  }
  .hero-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.12fr) minmax(300px, 380px);
    gap: 56px;
    align-items: center;
  }
  .hero-title {
    margin: 0;
    font-size: clamp(2.55rem, 5.2vw, 4.35rem);
    line-height: 1.03;
    letter-spacing: -0.038em;
    font-weight: 800;
    text-wrap: balance;
    max-width: 13ch;
  }
  .hero-lead {
    margin: 22px 0 0;
    font-size: clamp(1.05rem, 1.5vw, 1.22rem);
    line-height: 1.58;
    color: var(--muted);
    max-width: 48ch;
  }
  .hero-ctas {
    margin-top: 30px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }
  .hero-meta-row {
    margin-top: 18px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 18px;
  }
  .gesture-strip {
    margin-top: 36px;
    padding-top: 24px;
    border-top: 1px solid var(--line);
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .gesture-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 14px;
    border-radius: 12px;
    background: var(--surface);
    border: 1px solid var(--line);
    color: var(--ink);
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1), border-color 150ms ease, background-color 150ms ease;
  }
  .gesture-btn:hover { transform: translateY(-1px); }
  .gesture-btn .g-weight {
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  .gesture-btn.is-skip { color: var(--skip); }
  .gesture-btn.is-skip:hover { border-color: var(--skip); background: color-mix(in srgb, var(--skip) 8%, var(--surface)); }
  .gesture-btn.is-read { color: var(--reader); }
  .gesture-btn.is-read:hover { border-color: var(--reader); background: color-mix(in srgb, var(--reader) 8%, var(--surface)); }
  .gesture-btn.is-save { color: var(--save); }
  .gesture-btn.is-save:hover { border-color: var(--save); background: color-mix(in srgb, var(--save) 8%, var(--surface)); }

  .signal-readout {
    margin-top: 14px;
    min-height: 24px;
    font-size: 13px;
    color: var(--muted);
    display: flex;
    align-items: center;
    gap: 8px;
    font-variant-numeric: tabular-nums;
  }
  .signal-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--orange);
    flex-shrink: 0;
  }

  /* iPhone 17 Pro Hardware Frame */
  .hero-phone-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }
  .iphone-frame {
    position: relative;
    width: 318px;
    height: 648px;
    border-radius: 50px;
    padding: 10px;
    background: linear-gradient(155deg, #4b505d 0%, #1d2028 45%, #373c48 100%);
    box-shadow:
      0 32px 68px -24px rgba(14, 16, 23, 0.42),
      0 10px 24px -10px rgba(14, 16, 23, 0.24),
      inset 0 0 0 1px rgba(255, 255, 255, 0.16);
  }
  .iphone-frame.compact {
    width: 100%;
    max-width: 286px;
    height: 586px;
    border-radius: 44px;
    padding: 9px;
    box-shadow:
      0 26px 54px -22px rgba(0, 0, 0, 0.72),
      0 0 0 1px rgba(255, 255, 255, 0.09),
      inset 0 0 0 1px rgba(255, 255, 255, 0.22);
  }
  .iphone-screen {
    position: relative;
    width: 100%;
    height: 100%;
    border-radius: 41px;
    overflow: hidden;
    background: var(--ph-paper);
    color: var(--ph-ink);
    display: flex;
    flex-direction: column;
    user-select: none;
    -webkit-user-select: none;
  }
  .iphone-frame.compact .iphone-screen {
    border-radius: 36px;
  }
  .ios-shot {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .ios-fallback {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
  }
  .ios-fallback[hidden] { display: none; }
  .ios-statusbar {
    height: 44px;
    padding: 12px 22px 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--ph-ink);
    flex-shrink: 0;
    position: relative;
    z-index: 5;
  }
  .ios-island {
    position: absolute;
    left: 50%;
    top: 10px;
    transform: translateX(-50%);
    width: 92px;
    height: 25px;
    border-radius: 999px;
    background: #090a0d;
  }
  .iphone-frame.compact .ios-island {
    width: 82px;
    height: 22px;
    top: 9px;
  }
  .ios-status-right {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .ios-home-bar {
    position: absolute;
    bottom: 7px;
    left: 50%;
    transform: translateX(-50%);
    width: 108px;
    height: 4px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--ph-ink) 32%, transparent);
    z-index: 10;
    pointer-events: none;
  }

  .preview-bar {
    width: 318px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 12px;
    color: var(--muted);
    white-space: nowrap;
  }
  .theme-toggle {
    display: inline-flex;
    align-items: center;
    padding: 3px;
    border-radius: 10px;
    background: var(--surface-alt);
    border: 1px solid var(--line);
    gap: 2px;
  }
  .theme-toggle button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border: 0;
    background: transparent;
    color: var(--muted);
    font-size: 11px;
    font-weight: 700;
    padding: 4px 8px;
    border-radius: 7px;
    cursor: pointer;
    transition: background-color 140ms ease, color 140ms ease;
  }
  .theme-toggle button[aria-pressed="true"] {
    background: var(--surface);
    color: var(--ink);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  }

  /* Inside Phone: Deck */
  .ph-deck-app {
    flex: 1;
    min-height: 0;
    padding: 6px 15px 18px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .ph-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .ph-brand {
    margin: 0;
    font-size: 22px;
    line-height: 1.05;
    font-weight: 800;
    letter-spacing: -0.03em;
  }
  .ph-sub {
    margin: 2px 0 0;
    font-size: 11px;
    color: var(--ph-muted);
    font-variant-numeric: tabular-nums;
  }
  .ph-refresh {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: 1px solid var(--ph-line);
    background: var(--ph-surface);
    color: var(--ph-ink);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
  }
  .ph-stack {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .ph-card {
    position: absolute;
    inset: 0 0 8px 0;
    border-radius: 22px;
    background: var(--ph-surface);
    border: 1px solid var(--ph-line);
    box-shadow: 0 10px 26px -12px rgba(14, 16, 23, 0.18);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transform-origin: 50% 85%;
    touch-action: none;
    will-change: transform, opacity;
  }
  .ph-card.is-top { cursor: grab; }
  .ph-card.is-top:active { cursor: grabbing; }
  .ph-card-bar {
    height: 5px;
    width: 100%;
    flex-shrink: 0;
  }
  .ph-card-body {
    flex: 1;
    padding: 17px 17px 14px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 10px;
    min-height: 0;
  }
  .ph-meta-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .ph-feed-pill {
    padding: 4px 8px;
    border-radius: 8px;
    background: var(--ph-alt);
    font-size: 10.5px;
    font-weight: 700;
    color: var(--ph-ink);
    max-width: 155px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ph-meta {
    font-size: 10.5px;
    color: var(--ph-muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .ph-card-title {
    margin: 10px 0 0;
    font-family: var(--font-serif);
    font-size: 20.5px;
    line-height: 1.24;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: var(--ph-ink);
  }
  .iphone-frame.compact .ph-card-title { font-size: 18px; }
  .ph-author {
    margin: 6px 0 0;
    font-size: 11px;
    font-weight: 600;
    color: var(--ph-muted);
  }
  .ph-excerpt {
    margin: 9px 0 0;
    font-size: 12.5px;
    line-height: 1.48;
    color: color-mix(in srgb, var(--ph-ink) 78%, transparent);
  }
  .iphone-frame.compact .ph-excerpt { font-size: 11.5px; }
  .ph-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-bottom: 8px;
  }
  .ph-tag {
    padding: 3px 7px;
    border-radius: 7px;
    background: var(--ph-alt);
    font-size: 10px;
    font-weight: 600;
    color: var(--ph-muted);
  }
  .ph-hints {
    padding-top: 8px;
    border-top: 1px solid var(--ph-line);
    display: flex;
    justify-content: space-between;
    font-size: 10px;
    font-weight: 700;
  }
  .ph-h-skip { color: var(--ph-skip); }
  .ph-h-read { color: var(--ph-reader); }
  .ph-h-save { color: var(--ph-save); }

  .ph-stamp {
    position: absolute;
    top: 22px;
    padding: 5px 10px;
    border-radius: 9px;
    border: 2.5px solid currentColor;
    font-size: 14px;
    font-weight: 800;
    letter-spacing: 0.08em;
    opacity: 0;
    pointer-events: none;
    background: color-mix(in srgb, var(--ph-surface) 90%, transparent);
  }
  .ph-stamp.skip { right: 16px; color: var(--ph-skip); transform: rotate(10deg); }
  .ph-stamp.save { left: 16px; color: var(--ph-save); transform: rotate(-10deg); }
  .ph-stamp.read { left: 50%; top: auto; bottom: 52px; transform: translateX(-50%); color: var(--ph-reader); }

  .ph-empty {
    position: absolute;
    inset: 0 0 8px 0;
    border-radius: 22px;
    border: 1px dashed var(--ph-line);
    background: var(--ph-surface);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 24px;
    text-align: center;
    gap: 10px;
  }
  .ph-empty-title {
    margin: 0;
    font-family: var(--font-serif);
    font-size: 21px;
    font-weight: 700;
  }
  .ph-empty-sub {
    margin: 0;
    font-size: 12.5px;
    color: var(--ph-muted);
  }
  .ph-reset-btn {
    margin-top: 6px;
    height: 36px;
    padding: 0 16px;
    border-radius: 10px;
    border: 0;
    background: var(--ph-reader);
    color: #fff;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .ph-dock {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: 2px 0 4px;
    flex-shrink: 0;
  }
  .dock-btn {
    width: 48px;
    height: 48px;
    border-radius: 50%;
    border: 1.5px solid var(--ph-line);
    background: var(--ph-surface);
    color: var(--ph-ink);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-shadow: 0 6px 14px -8px rgba(14, 16, 23, 0.2);
    transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease;
  }
  .dock-btn:active { transform: scale(0.92); }
  .dock-btn:disabled { opacity: 0.35; cursor: not-allowed; }
  .dock-btn.sm { width: 38px; height: 38px; }
  .dock-btn.skip { color: var(--ph-skip); border-color: color-mix(in srgb, var(--ph-skip) 38%, var(--ph-line)); }
  .dock-btn.read { color: var(--ph-reader); border-color: color-mix(in srgb, var(--ph-reader) 38%, var(--ph-line)); }
  .dock-btn.save { color: var(--ph-save); border-color: color-mix(in srgb, var(--ph-save) 38%, var(--ph-line)); }

  .iphone-frame.compact .dock-btn { width: 42px; height: 42px; }
  .iphone-frame.compact .dock-btn.sm { width: 34px; height: 34px; }

  /* Dark Obsidian Showcase Band */
  .obsidian-band {
    background: var(--obsidian);
    color: var(--obsidian-ink);
    padding: 84px 0;
    border-block: 1px solid var(--obsidian-line);
  }
  .section-head {
    max-width: 640px;
    margin-bottom: 40px;
  }
  .section-head.center {
    margin-inline: auto;
    text-align: center;
  }
  .section-title {
    margin: 0;
    font-size: clamp(2rem, 3.6vw, 2.95rem);
    line-height: 1.08;
    letter-spacing: -0.032em;
    font-weight: 800;
    text-wrap: balance;
  }
  .section-sub {
    margin: 14px 0 0;
    font-size: 16.5px;
    line-height: 1.56;
    color: var(--muted);
  }
  .obsidian-band .section-sub { color: var(--obsidian-muted); }

  .screen-tabs {
    display: none;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 24px;
  }
  .screen-tab {
    border: 1px solid var(--obsidian-line);
    background: var(--obsidian-surface);
    color: var(--obsidian-muted);
    padding: 9px 14px;
    border-radius: 10px;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
  }
  .screen-tab[aria-selected="true"] {
    background: var(--obsidian-ink);
    color: #11131a;
    border-color: var(--obsidian-ink);
  }

  .showcase-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 22px;
    align-items: start;
  }
  .shot-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }
  .shot-cap {
    text-align: center;
    max-width: 260px;
  }
  .shot-cap h3 {
    margin: 0;
    font-size: 15.5px;
    font-weight: 700;
    color: var(--obsidian-ink);
  }
  .shot-cap p {
    margin: 4px 0 0;
    font-size: 13.5px;
    line-height: 1.45;
    color: var(--obsidian-muted);
  }

  /* Inside Phone: Reader */
  .ph-nav-bar {
    height: 36px;
    padding: 0 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid var(--ph-line);
    font-size: 11.5px;
    font-weight: 700;
    flex-shrink: 0;
  }
  .ph-nav-action {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    color: var(--ph-reader);
  }
  .ph-reader-body {
    flex: 1;
    padding: 12px 16px 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow: hidden;
  }
  .ph-prog-lbl {
    font-size: 10px;
    font-weight: 700;
    color: var(--ph-save);
    font-variant-numeric: tabular-nums;
  }
  .ph-prog-track {
    height: 4px;
    border-radius: 99px;
    background: var(--ph-alt);
    overflow: hidden;
    margin-top: 4px;
  }
  .ph-prog-fill {
    width: 42%;
    height: 100%;
    border-radius: 99px;
    background: var(--ph-save);
  }
  .ph-toolbar {
    display: flex;
    flex-wrap: nowrap;
    gap: 4px;
  }
  .ph-tool-chip {
    padding: 4px 6.5px;
    border-radius: 7px;
    background: var(--ph-surface);
    border: 1px solid var(--ph-line);
    font-size: 9.2px;
    font-weight: 700;
    color: var(--ph-ink);
    white-space: nowrap;
  }
  .ph-tool-chip.accent {
    background: color-mix(in srgb, var(--ph-reader) 14%, transparent);
    border-color: transparent;
    color: var(--ph-reader);
  }
  .ph-r-title {
    margin: 2px 0 0;
    font-family: var(--font-serif);
    font-size: 19px;
    line-height: 1.2;
    font-weight: 700;
    color: var(--ph-ink);
  }
  .ph-r-meta {
    margin: -4px 0 0;
    font-size: 10.5px;
    color: var(--ph-muted);
  }
  .ph-divider {
    height: 1px;
    background: var(--ph-line);
  }
  .ph-r-p {
    margin: 0;
    font-family: var(--font-serif);
    font-size: 11.4px;
    line-height: 1.5;
    color: color-mix(in srgb, var(--ph-ink) 90%, transparent);
  }
  .ph-r-quote {
    margin: 0;
    padding-left: 10px;
    border-left: 2.5px solid var(--ph-reader);
    font-family: var(--font-serif);
    font-style: italic;
    font-size: 11px;
    line-height: 1.45;
    color: var(--ph-muted);
  }
  .ph-reader-foot {
    padding: 10px 14px 20px;
    border-top: 1px solid var(--ph-line);
    background: color-mix(in srgb, var(--ph-paper) 94%, transparent);
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    flex-shrink: 0;
  }
  .ph-foot-btn {
    height: 36px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11.5px;
    font-weight: 700;
  }
  .ph-foot-btn.outline {
    background: var(--ph-surface);
    border: 1px solid color-mix(in srgb, var(--ph-reader) 48%, transparent);
    color: var(--ph-reader);
  }
  .ph-foot-btn.solid {
    background: var(--ph-save);
    color: #fff;
  }
  [data-phone-theme="dark"] .ph-foot-btn.solid { color: #052318; }

  /* Inside Phone: Insights */
  .ph-insights {
    flex: 1;
    padding: 4px 13px 22px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow: hidden;
  }
  .ph-large-title {
    margin: 0;
    font-size: 21px;
    font-weight: 800;
    letter-spacing: -0.03em;
  }
  .ph-kpi-row {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 5px;
  }
  .ph-kpi {
    background: var(--ph-surface);
    border: 1px solid var(--ph-line);
    border-radius: 11px;
    padding: 7px 3px;
    text-align: center;
  }
  .ph-kpi strong {
    display: block;
    font-size: 14.5px;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
  }
  .ph-kpi span {
    display: block;
    margin-top: 2px;
    font-size: 8px;
    font-weight: 600;
    color: var(--ph-muted);
  }
  .ph-panel {
    background: var(--ph-surface);
    border: 1px solid var(--ph-line);
    border-radius: 13px;
    padding: 9.5px 10.5px;
    display: flex;
    flex-direction: column;
    gap: 5.5px;
  }
  .ph-panel h4 {
    margin: 0;
    font-size: 12px;
    font-weight: 700;
  }
  .ph-panel p {
    margin: 0;
    font-size: 10px;
    line-height: 1.4;
    color: var(--ph-muted);
  }
  .ph-btn-pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .ph-mini-btn {
    padding: 7px 6px;
    border-radius: 8px;
    text-align: center;
    font-size: 9.5px;
    font-weight: 700;
  }
  .ph-mini-btn.indigo { background: var(--ph-reader); color: #fff; }
  .ph-mini-btn.alt { background: var(--ph-alt); color: var(--ph-ink); }
  .ph-sync-note {
    padding-top: 6px;
    border-top: 1px solid var(--ph-line);
    font-size: 9px;
    color: var(--ph-muted);
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .ph-sync-ok { color: var(--ph-save); font-weight: 700; }
  .ph-aff-item { display: flex; flex-direction: column; gap: 3px; }
  .ph-aff-top { display: flex; justify-content: space-between; font-size: 10px; font-weight: 700; }
  .ph-aff-bar { height: 5px; border-radius: 99px; background: var(--ph-alt); overflow: hidden; }
  .ph-aff-bar > i { display: block; height: 100%; border-radius: 99px; }
  .ph-aff-meta { font-size: 8.5px; color: var(--ph-muted); }

  /* Inside Phone: Settings */
  .ph-set-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 0;
    border-bottom: 1px solid var(--ph-line);
    font-size: 10.5px;
  }
  .ph-set-row:last-child { border-bottom: 0; padding-bottom: 0; }
  .ph-set-row b { font-weight: 700; }
  .ph-set-val {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    color: var(--ph-muted);
    font-weight: 600;
  }
  .ph-url-box {
    font-family: var(--font-mono);
    font-size: 8.2px;
    padding: 6px 8px;
    border-radius: 8px;
    background: var(--ph-alt);
    color: var(--ph-ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .ph-icon-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 7px;
  }
  .ph-icon-opt {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 7px 4px;
    border-radius: 10px;
    border: 1.5px solid var(--ph-line);
    background: var(--ph-alt);
    font-size: 9px;
    font-weight: 700;
    color: var(--ph-muted);
  }
  .ph-icon-opt.active {
    border-color: var(--ph-reader);
    color: var(--ph-ink);
    background: color-mix(in srgb, var(--ph-reader) 8%, var(--ph-surface));
  }
  .mini-icon { width: 34px; height: 34px; display: block; border-radius: 8px; }

  /* Generic Light Sections */
  .section {
    padding: 88px 0;
  }
  .section + .section {
    border-top: 1px solid var(--line);
  }

  /* MCP Section */
  .mcp-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.08fr);
    gap: 56px;
    align-items: start;
  }
  .signal-ledger {
    margin-top: 28px;
    border-top: 1px solid var(--line);
  }
  .signal-row {
    display: grid;
    grid-template-columns: 78px 1fr;
    gap: 14px;
    padding: 15px 0;
    border-bottom: 1px solid var(--line);
    align-items: start;
  }
  .sig-num {
    font-family: var(--font-mono);
    font-size: 12.5px;
    font-weight: 500;
    padding: 4px 8px;
    border-radius: 8px;
    text-align: center;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .sig-num.neg { color: var(--skip); background: color-mix(in srgb, var(--skip) 11%, transparent); }
  .sig-num.zero { color: var(--muted); background: var(--surface-alt); }
  .sig-num.mid { color: var(--reader); background: color-mix(in srgb, var(--reader) 12%, transparent); }
  .sig-num.hi { color: var(--save); background: color-mix(in srgb, var(--save) 12%, transparent); }
  .signal-row h3 {
    margin: 0;
    font-size: 15.5px;
    font-weight: 700;
  }
  .signal-row p {
    margin: 3px 0 0;
    font-size: 14px;
    line-height: 1.5;
    color: var(--muted);
  }

  .code-window {
    background: #10131a;
    border: 1px solid #262c3b;
    border-radius: 20px;
    overflow: hidden;
    color: #e5e7eb;
    box-shadow: 0 24px 52px -28px rgba(14, 16, 23, 0.52);
  }
  .code-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 12px 16px;
    border-bottom: 1px solid #232836;
    background: #151923;
  }
  .code-tabs {
    display: flex;
    gap: 6px;
  }
  .code-tab {
    border: 0;
    background: transparent;
    color: #9ca3af;
    font-size: 12.5px;
    font-weight: 700;
    padding: 6px 11px;
    border-radius: 8px;
    cursor: pointer;
    transition: background-color 140ms ease, color 140ms ease;
  }
  .code-tab[aria-selected="true"] {
    background: #23293a;
    color: #f4f4f6;
  }
  .copy-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border: 1px solid #2e3547;
    background: #1a1f2c;
    color: #d1d5db;
    font-size: 12px;
    font-weight: 600;
    padding: 5px 10px;
    border-radius: 8px;
    cursor: pointer;
  }
  .copy-btn:hover { border-color: #4b5563; color: #fff; }
  .code-pane {
    margin: 0;
    padding: 20px 22px;
    font-size: 12.5px;
    line-height: 1.65;
    overflow-x: auto;
    color: #e5e7eb;
  }
  .code-pane[hidden] { display: none; }
  .tok-k { color: #93c5fd; }
  .tok-s { color: #6ee7b7; }
  .tok-h { color: #ff824a; font-weight: 500; }
  .tok-m { color: #9ca3af; }
  .tools-foot {
    padding: 13px 18px;
    border-top: 1px solid #232836;
    background: #131721;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    font-size: 11.5px;
    color: #9ca3af;
  }
  .tools-foot code {
    color: #d1d5db;
    background: #1c2231;
    border: 1px solid #2c3448;
    border-radius: 6px;
    padding: 2px 7px;
    font-size: 11px;
  }

  /* Integration Ledger */
  .ledger-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 56px;
  }
  .ledger-col h3 {
    margin: 0 0 18px;
    font-size: 20px;
    font-weight: 800;
    letter-spacing: -0.02em;
    padding-bottom: 12px;
    border-bottom: 2px solid var(--ink);
  }
  .ledger-group {
    padding: 18px 0;
    border-bottom: 1px solid var(--line);
    display: grid;
    grid-template-columns: 148px 1fr;
    gap: 16px;
    align-items: baseline;
  }
  .ledger-group-label {
    font-size: 12.5px;
    font-weight: 700;
    color: var(--muted);
  }
  .ledger-items {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    font-size: 15px;
    font-weight: 600;
  }

  /* Self-Hosting Section */
  .selfhost-grid {
    display: grid;
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.15fr);
    gap: 56px;
    align-items: start;
  }
  .selfhost-cta {
    margin-top: 22px;
  }
  .selfhost-list {
    border-top: 1px solid var(--line);
  }
  .selfhost-item {
    padding: 18px 0;
    border-bottom: 1px solid var(--line);
  }
  .selfhost-item h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
  }
  .selfhost-item p {
    margin: 5px 0 0;
    font-size: 14.5px;
    line-height: 1.56;
    color: var(--muted);
    max-width: 58ch;
  }

  /* Pricing */
  .pricing-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 24px;
    align-items: stretch;
  }
  .price-col {
    border: 1px solid var(--line);
    background: var(--surface);
    border-radius: 22px;
    padding: 32px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 24px;
  }
  .price-col.featured {
    background: var(--obsidian-surface);
    border-color: var(--obsidian-line);
    color: var(--obsidian-ink);
  }
  .price-name {
    margin: 0;
    font-size: 20px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }
  .price-figure {
    margin: 10px 0 6px;
    font-size: 44px;
    line-height: 1;
    font-weight: 800;
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
  }
  .price-term {
    margin: 0;
    font-size: 14px;
    color: var(--muted);
  }
  .price-col.featured .price-term { color: var(--obsidian-muted); }
  .check-list {
    margin: 22px 0 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 11px;
    font-size: 14.5px;
  }
  .check-list li {
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }
  .check-list svg {
    flex-shrink: 0;
    margin-top: 3px;
    color: var(--save);
  }
  .price-col.featured .check-list svg { color: var(--orange); }

  /* Name Colophon */
  .colophon {
    margin-top: 44px;
    padding-top: 28px;
    border-top: 1px solid var(--line);
    display: grid;
    grid-template-columns: 220px 1fr;
    gap: 16px 36px;
    align-items: baseline;
  }
  .colophon h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 800;
    letter-spacing: -0.015em;
  }
  .colophon p {
    margin: 0;
    font-size: 15px;
    line-height: 1.6;
    color: var(--muted);
    max-width: 66ch;
  }
  .colophon strong {
    color: var(--ink);
    font-weight: 700;
  }

  /* Closing Band */
  .closing-band {
    background: var(--obsidian);
    color: var(--obsidian-ink);
    padding: 84px 0;
    border-top: 1px solid var(--obsidian-line);
    text-align: center;
  }
  .closing-mark {
    display: flex;
    justify-content: center;
    margin-bottom: 22px;
  }
  .closing-title {
    margin: 0 auto;
    max-width: 15ch;
    font-size: clamp(2.1rem, 4.2vw, 3.4rem);
    line-height: 1.05;
    letter-spacing: -0.035em;
    font-weight: 800;
    text-wrap: balance;
  }
  .closing-sub {
    margin: 16px auto 0;
    max-width: 46ch;
    font-size: 16.5px;
    color: var(--obsidian-muted);
  }
  .closing-ctas {
    margin-top: 30px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
  }

  /* Legal & Support Pages */
  .doc-main {
    padding: 56px 0 72px;
  }
  .doc-title {
    margin: 0;
    font-size: clamp(2.1rem, 4vw, 3rem);
    line-height: 1.08;
    letter-spacing: -0.032em;
    font-weight: 800;
  }
  .doc-updated {
    margin: 10px 0 0;
    font-size: 14px;
    font-weight: 600;
    color: var(--muted);
  }
  .doc-lead {
    margin: 16px 0 28px;
    font-size: 17.5px;
    line-height: 1.56;
    color: var(--muted);
    max-width: 62ch;
  }
  .doc-section {
    padding: 24px 0;
    border-top: 1px solid var(--line);
  }
  .doc-section h2 {
    margin: 0 0 10px;
    font-size: 20px;
    font-weight: 800;
    letter-spacing: -0.015em;
  }
  .doc-section p, .doc-section li {
    font-size: 15.5px;
    line-height: 1.62;
    max-width: 68ch;
  }
  .doc-section ul, .doc-section ol { padding-left: 20px; margin: 8px 0 0; }
  .doc-section li { margin: 7px 0; }
  .doc-section a { color: var(--reader); text-underline-offset: 3px; }
  .doc-section code {
    font-size: 13px;
    background: var(--surface-alt);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 2px 6px;
  }

  /* Footer */
  .site-footer {
    border-top: 1px solid var(--line);
    background: var(--paper);
    padding: 32px 0;
    font-size: 13.5px;
    color: var(--muted);
  }
  .footer-inner {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 14px;
  }
  .footer-links {
    display: flex;
    flex-wrap: wrap;
    gap: 18px;
    font-weight: 600;
  }
  .footer-links a {
    text-decoration: none;
    transition: color 150ms ease;
  }
  .footer-links a:hover { color: var(--ink); }

  /* Responsive */
  @media (max-width: 1080px) {
    .screen-tabs { display: flex; }
    .showcase-grid {
      grid-template-columns: 1fr;
      justify-items: center;
    }
    .shot-col { display: none; }
    .shot-col.is-active { display: flex; }
  }
  @media (max-width: 960px) {
    .hero { padding: 38px 0 56px; }
    .hero-grid {
      grid-template-columns: 1fr;
      gap: 44px;
    }
    .hero-title { max-width: 16ch; }
    .mcp-grid,
    .ledger-grid,
    .selfhost-grid,
    .pricing-grid,
    .colophon {
      grid-template-columns: 1fr;
      gap: 36px;
    }
    .colophon { gap: 10px; }
    .nav-links .hide-sm { display: none; }
  }
  @media (max-width: 560px) {
    .wrap { padding-inline: 18px; }
    .wrap-narrow { padding-inline: 18px; }
    .nav-links { gap: 14px; font-size: 13px; }
    .ledger-group { grid-template-columns: 1fr; gap: 6px; }
    .price-col { padding: 24px; }
    .iphone-frame { width: 296px; height: 616px; border-radius: 46px; }
    .preview-bar { width: 296px; }
  }
  @media (prefers-reduced-motion: reduce) {
    html { scroll-behavior: auto; }
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }
`

function pageShell(title, description, currentPath, bodyHtml, extraScript = '') {
  const nav = [
    { href: '/#screenshots', label: 'Screenshots', cls: 'hide-sm' },
    { href: '/#mcp', label: 'AI MCP', cls: 'hide-sm' },
    { href: '/#sources', label: 'Feeds', cls: 'hide-sm' },
    { href: '/privacy', label: 'Privacy', cls: '' },
    { href: '/support', label: 'Support', cls: '' },
    { href: GITHUB_URL, label: 'GitHub', cls: 'hide-sm' },
  ]
    .map(
      (item) =>
        `<a href="${item.href}"${item.cls ? ` class="${item.cls}"` : ''}${currentPath === item.href ? ' aria-current="page"' : ''}>${item.label}</a>`
    )
    .join('')

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeAttr(description)}" />
  <meta name="theme-color" content="#0e1017" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=JetBrains+Mono:wght@400;500&family=Source+Serif+4:ital,opsz,wght@0,8..60,600;0,8..60,700;1,8..60,400&display=swap" />
  <style>${SHARED_CSS}</style>
</head>
<body>
  <header class="site-header">
    <div class="wrap nav-inner">
      <a class="brand-link" href="/" aria-label="Bleedr home">
        ${brandMarkSvg(30)}
        <span>Bleedr</span>
      </a>
      <nav class="nav-links" aria-label="Primary navigation">
        ${nav}
      </nav>
    </div>
  </header>
  ${bodyHtml}
  <footer class="site-footer">
    <div class="wrap footer-inner">
      <span>Bleedr. Swipe-first RSS &amp; OPDS reader for iOS.</span>
      <div class="footer-links">
        <a href="/privacy">Privacy</a>
        <a href="/support">Support</a>
        <a href="${GITHUB_URL}">GitHub</a>
        <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>
      </div>
    </div>
  </footer>
  ${extraScript}
</body>
</html>`
}

function phoneChrome(innerHtml, compact = false) {
  return `<div class="iphone-frame${compact ? ' compact' : ''}">
    <div class="iphone-screen">
      ${innerHtml}
      <div class="ios-home-bar" aria-hidden="true"></div>
    </div>
  </div>`
}

function statusBarHtml() {
  return `<div class="ios-statusbar" aria-hidden="true">
    <span>9:41</span>
    <span class="ios-island"></span>
    <span class="ios-status-right">${ICONS.wifi}${ICONS.battery}</span>
  </div>`
}

function renderDeckStaticFallback() {
  const top = SAMPLE_ARTICLES[0]
  return `${statusBarHtml()}
    <div class="ph-deck-app">
      <div class="ph-head">
        <div>
          <p class="ph-brand">Bleedr</p>
          <p class="ph-sub">12 unread · Miniflux</p>
        </div>
        <span class="ph-refresh" aria-hidden="true">${ICONS.refresh}</span>
      </div>
      <div class="ph-stack">
        <div class="ph-card" style="transform: translateY(18px) scale(0.92); opacity: 0.72;">
          <div class="ph-card-bar" style="background: #4F46E5;"></div>
        </div>
        <div class="ph-card" style="transform: translateY(9px) scale(0.96); opacity: 0.9;">
          <div class="ph-card-bar" style="background: #059669;"></div>
        </div>
        <div class="ph-card">
          <div class="ph-card-bar" style="background: ${top.accent};"></div>
          <div class="ph-card-body">
            <div>
              <div class="ph-meta-row">
                <span class="ph-feed-pill">${escapeHtml(top.feed)}</span>
                <span class="ph-meta">${escapeHtml(top.meta)}</span>
              </div>
              <p class="ph-card-title">${escapeHtml(top.title)}</p>
              <p class="ph-author">by ${escapeHtml(top.author)}</p>
              <p class="ph-excerpt">${escapeHtml(top.excerpt)}</p>
            </div>
            <div>
              <div class="ph-tags">${top.tags.map((t) => `<span class="ph-tag">#${escapeHtml(t)}</span>`).join('')}</div>
              <div class="ph-hints">
                <span class="ph-h-skip">← Skip</span>
                <span class="ph-h-read">↑ Reader</span>
                <span class="ph-h-save">Save →</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="ph-dock" aria-hidden="true">
        <span class="dock-btn sm">${ICONS.undo}</span>
        <span class="dock-btn skip">${ICONS.skip}</span>
        <span class="dock-btn read">${ICONS.reader}</span>
        <span class="dock-btn save">${ICONS.save}</span>
      </div>
    </div>`
}

function renderReaderFallback() {
  return `${statusBarHtml()}
    <div class="ph-nav-bar">
      <span class="ph-nav-action">${ICONS.arrowLeft} Stack</span>
      <span>Ink &amp; Switch</span>
      <span class="ph-nav-action">Safari</span>
    </div>
    <div class="ph-reader-body">
      <div>
        <div class="ph-prog-lbl">42% · Read</div>
        <div class="ph-prog-track"><div class="ph-prog-fill"></div></div>
      </div>
      <div class="ph-toolbar">
        <span class="ph-tool-chip">Aa−</span>
        <span class="ph-tool-chip">Aa+</span>
        <span class="ph-tool-chip">Serif</span>
        <span class="ph-tool-chip accent">Fetch Full</span>
        <span class="ph-tool-chip">Share</span>
      </div>
      <h4 class="ph-r-title">Why Local-First Software Survives Platform Shifts</h4>
      <p class="ph-r-meta">Martin Kleppmann · 8 min read</p>
      <div class="ph-divider"></div>
      <p class="ph-r-p">Most reading apps lock your archive inside their own servers. When a service shuts down, your reading history goes with it.</p>
      <blockquote class="ph-r-quote">Peeking at an article stays a skim. Bleedr waits until you pass 25% before counting it as read.</blockquote>
      <p class="ph-r-p">Open feeds and plain Markdown exports keep your archive portable.</p>
    </div>
    <div class="ph-reader-foot">
      <span class="ph-foot-btn outline">Done Reading</span>
      <span class="ph-foot-btn solid">Save</span>
    </div>`
}

function renderInsightsFallback() {
  return `${statusBarHtml()}
    <div class="ph-insights">
      <p class="ph-large-title">Insights</p>
      <div class="ph-kpi-row">
        <div class="ph-kpi"><strong id="ins-total" style="color: var(--ph-ink);">18</strong><span>Signals</span></div>
        <div class="ph-kpi"><strong id="ins-saved" style="color: var(--ph-save);">6</strong><span>Saved</span></div>
        <div class="ph-kpi"><strong id="ins-read" style="color: var(--ph-reader);">7</strong><span>Read ≥25%</span></div>
        <div class="ph-kpi"><strong id="ins-skipped" style="color: var(--ph-skip);">5</strong><span>Skipped</span></div>
      </div>
      <div class="ph-panel">
        <h4>AI Agent Taste Profile</h4>
        <p>Export skips, verified ≥25% reads, and saves as Markdown or raw JSONL.</p>
        <div class="ph-btn-pair">
          <span class="ph-mini-btn indigo">Share Markdown</span>
          <span class="ph-mini-btn alt">Share JSONL</span>
        </div>
        <div class="ph-sync-note">
          <span>All events synced to MCP</span>
          <span class="ph-sync-ok">Copy MCP</span>
        </div>
      </div>
      <div class="ph-panel">
        <h4>Feed Affinity</h4>
        <div class="ph-aff-item">
          <div class="ph-aff-top"><span>Ink &amp; Switch</span><span style="color: var(--ph-save); font-variant-numeric: tabular-nums;">+9</span></div>
          <div class="ph-aff-bar"><i style="width: 86%; background: var(--ph-save);"></i></div>
          <div class="ph-aff-meta">2 saved · 2 read · avg 64% (4m 10s)</div>
        </div>
        <div class="ph-aff-item">
          <div class="ph-aff-top"><span>Crypto Daily</span><span style="color: var(--ph-skip); font-variant-numeric: tabular-nums;">−3</span></div>
          <div class="ph-aff-bar"><i style="width: 24%; background: var(--ph-skip);"></i></div>
          <div class="ph-aff-meta">0 saved · 0 read · 3 skipped</div>
        </div>
      </div>
      <div class="ph-panel">
        <h4>Topic Signals</h4>
        <div class="ph-tags" style="margin: 0;">
          <span class="ph-tag" style="color: var(--ph-save); background: color-mix(in srgb, var(--ph-save) 14%, transparent);">#local-first +9</span>
          <span class="ph-tag" style="color: var(--ph-save); background: color-mix(in srgb, var(--ph-save) 14%, transparent);">#ios +6</span>
          <span class="ph-tag" style="color: var(--ph-skip); background: color-mix(in srgb, var(--ph-skip) 14%, transparent);">#noise −3</span>
        </div>
      </div>
    </div>`
}

function renderSettingsFallback() {
  return `${statusBarHtml()}
    <div class="ph-insights">
      <p class="ph-large-title">Settings</p>
      <div class="ph-panel">
        <h4>Connections</h4>
        <div class="ph-set-row"><b>Feed Source</b><span class="ph-set-val">Miniflux ${ICONS.chevronRight}</span></div>
        <div class="ph-set-row"><b>Save For Later</b><span class="ph-set-val">Karakeep ${ICONS.chevronRight}</span></div>
      </div>
      <div class="ph-panel">
        <h4>Bleedr Cloud MCP</h4>
        <p>Private HTTPS endpoint keyed by Apple’s anonymous transaction ID.</p>
        <div class="ph-url-box">bleedr.drukhal.dev/u/bdr_.../mcp</div>
        <div class="ph-btn-pair">
          <span class="ph-mini-btn indigo">Copy MCP URL</span>
          <span class="ph-mini-btn alt">Copy JSON</span>
        </div>
        <div class="ph-sync-note">
          <span>2,000 event rolling cap</span>
          <span style="color: var(--ph-skip); font-weight: 700;">Rotate</span>
        </div>
      </div>
      <div class="ph-panel">
        <h4>App Icon</h4>
        <div class="ph-icon-row">
          <div class="ph-icon-opt active">${appIconTile('classic')}<span>Classic</span></div>
          <div class="ph-icon-opt">${appIconTile('editorial')}<span>Editorial</span></div>
          <div class="ph-icon-opt">${appIconTile('bleeding')}<span>Bleeding</span></div>
        </div>
      </div>
    </div>`
}

const CLIENT_SCRIPT = `<script>
(function () {
  var articles = ${JSON.stringify(SAMPLE_ARTICLES)};
  var stackEl = document.getElementById('hero-stack');
  var subEl = document.getElementById('hero-sub');
  var signalEl = document.getElementById('signal-readout');
  var undoBtn = document.getElementById('hero-undo');
  var resetHeaderBtn = document.getElementById('hero-reset-icon');
  var kTotal = document.getElementById('ins-total');
  var kSaved = document.getElementById('ins-saved');
  var kRead = document.getElementById('ins-read');
  var kSkipped = document.getElementById('ins-skipped');

  var topIndex = 0;
  var history = [];
  var baseStats = { total: 18, saved: 6, read: 7, skipped: 5 };
  var liveStats = { total: 0, saved: 0, read: 0, skipped: 0 };
  var animating = false;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function updateReadouts(label, weightText) {
    if (kTotal) kTotal.textContent = String(baseStats.total + liveStats.total);
    if (kSaved) kSaved.textContent = String(baseStats.saved + liveStats.saved);
    if (kRead) kRead.textContent = String(baseStats.read + liveStats.read);
    if (kSkipped) kSkipped.textContent = String(baseStats.skipped + liveStats.skipped);
    var rem = Math.max(0, articles.length - topIndex);
    if (subEl) subEl.textContent = rem === 0 ? 'All caught up' : rem + ' sample articles left';
    if (undoBtn) undoBtn.disabled = history.length === 0;
    if (signalEl && label) {
      signalEl.innerHTML = '<span class="signal-dot" aria-hidden="true"></span><span>' + esc(label) + ' <code style="font-size:12px;">' + esc(weightText) + '</code> (updated in Insights below)</span>';
    }
  }

  function buildCard(a, offset) {
    var el = document.createElement('div');
    el.className = 'ph-card' + (offset === 0 ? ' is-top' : '');
    var yOff = offset * 10;
    var scale = 1 - offset * 0.042;
    el.style.zIndex = String(10 - offset);
    el.style.transform = 'translate3d(0,' + yOff + 'px,0) scale(' + scale + ')';
    el.style.opacity = offset === 2 ? '0.72' : offset === 1 ? '0.9' : '1';
    el.innerHTML =
      '<div class="ph-card-bar" style="background:' + esc(a.accent) + ';"></div>' +
      '<div class="ph-stamp skip">SKIP</div>' +
      '<div class="ph-stamp save">SAVE</div>' +
      '<div class="ph-stamp read">READ</div>' +
      '<div class="ph-card-body">' +
        '<div>' +
          '<div class="ph-meta-row">' +
            '<span class="ph-feed-pill">' + esc(a.feed) + '</span>' +
            '<span class="ph-meta">' + esc(a.meta) + '</span>' +
          '</div>' +
          '<p class="ph-card-title">' + esc(a.title) + '</p>' +
          '<p class="ph-author">by ' + esc(a.author) + '</p>' +
          '<p class="ph-excerpt">' + esc(a.excerpt) + '</p>' +
        '</div>' +
        '<div>' +
          '<div class="ph-tags">' + a.tags.map(function (t) { return '<span class="ph-tag">#' + esc(t) + '</span>'; }).join('') + '</div>' +
          '<div class="ph-hints">' +
            '<span class="ph-h-skip">&larr; Skip</span>' +
            '<span class="ph-h-read">&uarr; Reader</span>' +
            '<span class="ph-h-save">Save &rarr;</span>' +
          '</div>' +
        '</div>' +
      '</div>';
    if (offset === 0) attachDrag(el);
    return el;
  }

  function renderDeck() {
    if (!stackEl) return;
    stackEl.innerHTML = '';
    if (topIndex >= articles.length) {
      var empty = document.createElement('div');
      empty.className = 'ph-empty';
      empty.innerHTML =
        '<p class="ph-empty-title">All caught up.</p>' +
        '<p class="ph-empty-sub">Your swipes updated the sample Insights screen below.</p>' +
        '<button type="button" class="ph-reset-btn" id="deck-replay-btn">Replay sample deck</button>';
      stackEl.appendChild(empty);
      var replay = document.getElementById('deck-replay-btn');
      if (replay) replay.addEventListener('click', resetDeck);
      updateReadouts();
      return;
    }
    var count = Math.min(3, articles.length - topIndex);
    for (var o = count - 1; o >= 0; o--) {
      stackEl.appendChild(buildCard(articles[topIndex + o], o));
    }
    updateReadouts();
  }

  function act(kind) {
    if (animating || topIndex >= articles.length) return;
    var topCard = stackEl && stackEl.querySelector('.ph-card.is-top');
    if (!topCard) return;
    animating = true;

    var skipStamp = topCard.querySelector('.ph-stamp.skip');
    var saveStamp = topCard.querySelector('.ph-stamp.save');
    var readStamp = topCard.querySelector('.ph-stamp.read');
    var tx = 0;
    var ty = 0;
    var rot = 0;
    var label = '';
    var weight = '';

    if (kind === 'skip') {
      tx = -360; ty = 24; rot = -18;
      if (skipStamp) skipStamp.style.opacity = '1';
      liveStats.total++; liveStats.skipped++;
      label = 'Skipped "' + articles[topIndex].feed + '"';
      weight = 'signal -1';
    } else if (kind === 'save') {
      tx = 360; ty = 24; rot = 18;
      if (saveStamp) saveStamp.style.opacity = '1';
      liveStats.total++; liveStats.saved++;
      label = 'Saved "' + articles[topIndex].feed + '"';
      weight = 'signal +3';
    } else {
      tx = 0; ty = -420; rot = 0;
      if (readStamp) readStamp.style.opacity = '1';
      liveStats.total++; liveStats.read++;
      label = 'Read >=25% "' + articles[topIndex].feed + '"';
      weight = 'signal +2';
    }

    history.push({ index: topIndex, kind: kind });
    topCard.style.transition = 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease';
    topCard.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0) rotate(' + rot + 'deg)';
    topCard.style.opacity = '0';

    setTimeout(function () {
      topIndex++;
      animating = false;
      renderDeck();
      updateReadouts(label, weight);
    }, 260);
  }

  function undo() {
    if (animating || history.length === 0) return;
    var last = history.pop();
    topIndex = last.index;
    liveStats.total = Math.max(0, liveStats.total - 1);
    if (last.kind === 'skip') liveStats.skipped = Math.max(0, liveStats.skipped - 1);
    if (last.kind === 'save') liveStats.saved = Math.max(0, liveStats.saved - 1);
    if (last.kind === 'read') liveStats.read = Math.max(0, liveStats.read - 1);
    renderDeck();
    updateReadouts('Undid last action', 'signal 0');
  }

  function resetDeck() {
    topIndex = 0;
    history = [];
    liveStats = { total: 0, saved: 0, read: 0, skipped: 0 };
    renderDeck();
    if (signalEl) {
      signalEl.innerHTML = '<span class="signal-dot" aria-hidden="true"></span><span>Drag a card or tap a button above to try it.</span>';
    }
  }

  function attachDrag(card) {
    var startX = 0;
    var startY = 0;
    var dx = 0;
    var dy = 0;
    var dragging = false;
    var skipStamp = card.querySelector('.ph-stamp.skip');
    var saveStamp = card.querySelector('.ph-stamp.save');
    var readStamp = card.querySelector('.ph-stamp.read');

    card.addEventListener('pointerdown', function (e) {
      if (animating) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      dx = 0;
      dy = 0;
      card.style.transition = 'none';
      if (card.setPointerCapture) card.setPointerCapture(e.pointerId);
    });

    card.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      dx = e.clientX - startX;
      dy = e.clientY - startY;
      var rot = dx * 0.055;
      card.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0) rotate(' + rot + 'deg)';
      if (skipStamp) skipStamp.style.opacity = dx < -20 ? String(Math.min(1, (-dx - 20) / 70)) : '0';
      if (saveStamp) saveStamp.style.opacity = dx > 20 ? String(Math.min(1, (dx - 20) / 70)) : '0';
      if (readStamp) readStamp.style.opacity = dy < -24 && Math.abs(dy) >= Math.abs(dx) * 0.85 ? String(Math.min(1, (-dy - 24) / 70)) : '0';
    });

    function release() {
      if (!dragging) return;
      dragging = false;
      if (dy < -75 && Math.abs(dy) >= Math.abs(dx) * 0.85) return act('read');
      if (dx < -78) return act('skip');
      if (dx > 78) return act('save');
      card.style.transition = 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)';
      card.style.transform = 'translate3d(0,0,0) rotate(0deg)';
      if (skipStamp) skipStamp.style.opacity = '0';
      if (saveStamp) saveStamp.style.opacity = '0';
      if (readStamp) readStamp.style.opacity = '0';
    }

    card.addEventListener('pointerup', release);
    card.addEventListener('pointercancel', release);
  }

  document.querySelectorAll('[data-action]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var kind = btn.getAttribute('data-action');
      if (kind === 'undo') undo();
      else act(kind);
    });
  });
  if (resetHeaderBtn) resetHeaderBtn.addEventListener('click', resetDeck);

  var heroRegion = document.getElementById('hero-phone-region');
  if (heroRegion) {
    heroRegion.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); act('skip'); }
      if (e.key === 'ArrowRight') { e.preventDefault(); act('save'); }
      if (e.key === 'ArrowUp') { e.preventDefault(); act('read'); }
      if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); undo(); }
    });
  }

  // Light / Dark iPhone screen theme toggle
  var root = document.documentElement;
  document.querySelectorAll('[data-set-phone-theme]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var mode = btn.getAttribute('data-set-phone-theme');
      if (mode === 'dark') root.setAttribute('data-phone-theme', 'dark');
      else root.removeAttribute('data-phone-theme');
      document.querySelectorAll('[data-set-phone-theme]').forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-set-phone-theme') === mode ? 'true' : 'false');
      });
    });
  });

  // Mobile/tablet showcase screen switcher
  document.querySelectorAll('[data-screen-tab]').forEach(function (tab) {
    tab.addEventListener('click', function () {
      var target = tab.getAttribute('data-screen-tab');
      document.querySelectorAll('[data-screen-tab]').forEach(function (t) {
        t.setAttribute('aria-selected', t.getAttribute('data-screen-tab') === target ? 'true' : 'false');
      });
      document.querySelectorAll('[data-screen-col]').forEach(function (col) {
        col.classList.toggle('is-active', col.getAttribute('data-screen-col') === target);
      });
    });
  });

  // MCP code tabs + Copy button
  var activeCodeId = 'code-json';
  document.querySelectorAll('[data-code-tab]').forEach(function (tab) {
    tab.addEventListener('click', function () {
      activeCodeId = tab.getAttribute('data-code-tab');
      document.querySelectorAll('[data-code-tab]').forEach(function (t) {
        t.setAttribute('aria-selected', t.getAttribute('data-code-tab') === activeCodeId ? 'true' : 'false');
      });
      document.querySelectorAll('.code-pane').forEach(function (pane) {
        pane.hidden = pane.id !== activeCodeId;
      });
    });
  });

  var copyBtn = document.getElementById('mcp-copy-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var pane = document.getElementById(activeCodeId);
      if (!pane || !navigator.clipboard) return;
      navigator.clipboard.writeText(pane.textContent || '').then(function () {
        var orig = copyBtn.innerHTML;
        copyBtn.textContent = 'Copied';
        setTimeout(function () { copyBtn.innerHTML = orig; }, 1400);
      });
    });
  }

  renderDeck();
})();
</script>`

export function landingHtml(screenshots = {}) {
  const deckUrl = resolveShotUrl(screenshots, 'deck')
  const readerUrl = resolveShotUrl(screenshots, 'reader')
  const insightsUrl = resolveShotUrl(screenshots, 'insights')
  const settingsUrl = resolveShotUrl(screenshots, 'settings')

  const heroInner = `${statusBarHtml()}
    <div class="ph-deck-app">
      <div class="ph-head">
        <div>
          <p class="ph-brand">Bleedr</p>
          <p class="ph-sub" id="hero-sub">4 sample articles left</p>
        </div>
        <button type="button" class="ph-refresh" id="hero-reset-icon" aria-label="Reset sample deck">${ICONS.refresh}</button>
      </div>
      <div class="ph-stack" id="hero-stack"></div>
      <div class="ph-dock">
        <button type="button" class="dock-btn sm" id="hero-undo" data-action="undo" aria-label="Undo last swipe" disabled>${ICONS.undo}</button>
        <button type="button" class="dock-btn skip" data-action="skip" aria-label="Skip article">${ICONS.skip}</button>
        <button type="button" class="dock-btn read" data-action="read" aria-label="Open and mark read">${ICONS.reader}</button>
        <button type="button" class="dock-btn save" data-action="save" aria-label="Save article for later">${ICONS.save}</button>
      </div>
    </div>`

  const body = `
  <main>
    <section class="hero">
      <div class="wrap hero-grid">
        <div>
          <h1 class="hero-title">Swipe through your RSS feeds.</h1>
          <p class="hero-lead">Swipe left to skip, right to save for later, or tap to open in Reader View. Connects to Miniflux, Feedbin, FreshRSS, local OPDS feeds, and more, with an optional MCP server so your AI tools know what you actually read.</p>
          <div class="hero-ctas">
            <a class="btn btn-primary" href="${APP_STORE_URL}" target="_blank" rel="noopener">${appleSvg()}<span>Download on the App Store</span></a>
            <a class="btn btn-secondary" href="${TESTFLIGHT_MAILTO}">Join TestFlight Beta</a>
          </div>
          <div class="hero-meta-row">
            <a class="text-link" href="${GITHUB_URL}">Open source on GitHub ${ICONS.arrowUpRight}</a>
            <a class="text-link" href="#screenshots">Explore iOS screens ${ICONS.arrowRight}</a>
          </div>
          <div class="gesture-strip" aria-label="Try Bleedr gestures">
            <button type="button" class="gesture-btn is-skip" data-action="skip"><span>Skip</span><span class="g-weight">&minus;1</span></button>
            <button type="button" class="gesture-btn is-read" data-action="read"><span>Read &ge;25%</span><span class="g-weight">+2</span></button>
            <button type="button" class="gesture-btn is-save" data-action="save"><span>Save</span><span class="g-weight">+3</span></button>
          </div>
          <div class="signal-readout" id="signal-readout" aria-live="polite">
            <span class="signal-dot" aria-hidden="true"></span>
            <span>Drag a card or tap a button above to try it.</span>
          </div>
        </div>
        <div class="hero-phone-col" id="hero-phone-region" tabindex="0" aria-label="Interactive Bleedr iPhone preview. Use left, right, up arrow keys or Z to undo.">
          ${phoneChrome(heroInner, false)}
          <div class="preview-bar">
            <span>Interactive sample deck</span>
            <div class="theme-toggle" role="group" aria-label="iPhone screen theme">
              <button type="button" data-set-phone-theme="light" aria-pressed="true">${ICONS.sun}<span>Light</span></button>
              <button type="button" data-set-phone-theme="dark" aria-pressed="false">${ICONS.moon}<span>Dark</span></button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="obsidian-band" id="screenshots">
      <div class="wrap">
        <div class="section-head">
          <h2 class="section-title">Four screens, native iOS.</h2>
          <p class="section-sub">Swipe cards, a clean reader, on-device insights, and straightforward server settings.</p>
        </div>
        <div class="screen-tabs" role="tablist" aria-label="iOS screenshots">
          <button type="button" class="screen-tab" role="tab" data-screen-tab="deck" aria-selected="true">Swipe Stack</button>
          <button type="button" class="screen-tab" role="tab" data-screen-tab="reader" aria-selected="false">Reader View</button>
          <button type="button" class="screen-tab" role="tab" data-screen-tab="insights" aria-selected="false">Taste Insights</button>
          <button type="button" class="screen-tab" role="tab" data-screen-tab="settings" aria-selected="false">Cloud MCP &amp; Icons</button>
        </div>
        <div class="showcase-grid">
          <div class="shot-col is-active" data-screen-col="deck">
            ${phoneChrome(renderPhoneContent('deck', deckUrl, renderDeckStaticFallback(), 'Bleedr Swipe Stack on iPhone'), true)}
            <div class="shot-cap">
              <h3>Swipe Stack</h3>
              <p>Drag left to skip, right to save, or tap to read.</p>
            </div>
          </div>
          <div class="shot-col" data-screen-col="reader">
            ${phoneChrome(renderPhoneContent('reader', readerUrl, renderReaderFallback(), 'Bleedr Native Reader View on iPhone'), true)}
            <div class="shot-cap">
              <h3>Reader View</h3>
              <p>Serif or sans type, Fetch Full, and a 25% read-depth bar.</p>
            </div>
          </div>
          <div class="shot-col" data-screen-col="insights">
            ${phoneChrome(renderPhoneContent('insights', insightsUrl, renderInsightsFallback(), 'Bleedr Taste Insights on iPhone'), true)}
            <div class="shot-cap">
              <h3>Taste Insights</h3>
              <p>Local stats, feed affinity bars, and Markdown or JSONL export.</p>
            </div>
          </div>
          <div class="shot-col" data-screen-col="settings">
            ${phoneChrome(renderPhoneContent('settings', settingsUrl, renderSettingsFallback(), 'Bleedr Cloud MCP and App Icons Settings on iPhone'), true)}
            <div class="shot-cap">
              <h3>Cloud MCP &amp; Icons</h3>
              <p>Copy or rotate your secret MCP URL, and pick from 3 app icons.</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="mcp">
      <div class="wrap mcp-grid">
        <div>
          <h2 class="section-title">Only count what you actually read.</h2>
          <p class="section-sub">Opening a link is not the same as reading it. Bleedr logs one clean outcome per article and serves it over Streamable HTTP MCP for Claude, ChatGPT Connectors, Cursor, Claude Code, and Antigravity.</p>
          <div class="signal-ledger">
            <div class="signal-row">
              <span class="sig-num neg">&minus;1</span>
              <div>
                <h3>Skip</h3>
                <p>Swiping left clears the card and logs a negative signal instead of marking it as read.</p>
              </div>
            </div>
            <div class="signal-row">
              <span class="sig-num zero">0</span>
              <div>
                <h3>Skim</h3>
                <p>Backing out below 25% stays neutral. Come back and finish it later and it upgrades to a read.</p>
              </div>
            </div>
            <div class="signal-row">
              <span class="sig-num mid">+2</span>
              <div>
                <h3>Verified Read</h3>
                <p>Only logged after enough active time in Reader View to cross 25%.</p>
              </div>
            </div>
            <div class="signal-row">
              <span class="sig-num hi">+3 / +4</span>
              <div>
                <h3>Save &amp; Read + Save</h3>
                <p>Swiping right sends the link to your read-later app. Reading and saving the same piece merges into one <code>+4</code>.</p>
              </div>
            </div>
          </div>
        </div>
        <div class="code-window">
          <div class="code-top">
            <div class="code-tabs" role="tablist" aria-label="MCP preview">
              <button type="button" class="code-tab" role="tab" data-code-tab="code-json" aria-selected="true">MCP Client Config</button>
              <button type="button" class="code-tab" role="tab" data-code-tab="code-md" aria-selected="false">Taste Profile (.md)</button>
            </div>
            <button type="button" class="copy-btn" id="mcp-copy-btn">${ICONS.copy}<span>Copy</span></button>
          </div>
          <pre class="code-pane" id="code-json"><code>{
  <span class="tok-k">"mcpServers"</span>: {
    <span class="tok-k">"bleedr"</span>: {
      <span class="tok-k">"url"</span>: <span class="tok-s">"https://bleedr.drukhal.dev/u/bdr_your_secret_token/mcp"</span>
    }
  }
}</code></pre>
          <pre class="code-pane" id="code-md" hidden><code><span class="tok-h"># Reading Taste Profile (Bleedr)</span>

<span class="tok-h">## Summary</span>
- Total signals: 18
- Saved: 6
- Actually read (&ge;25%): 7
- Skipped: 5
- Skimmed (&lt;25%): 0

<span class="tok-h">## Preferred Feeds</span>
- <span class="tok-s">Ink &amp; Switch</span> (score +9: 2 saved, 2 read, avg 64%)
- <span class="tok-s">Rauno Freiberg</span> (score +6: 1 saved, 1 read, avg 48%)

<span class="tok-h">## Frequently Skipped Feeds</span>
- <span class="tok-m">Crypto Daily (score -3: 3 skipped)</span></code></pre>
          <div class="tools-foot">
            <span>4 MCP tools:</span>
            <code>get_taste_profile</code>
            <code>get_feed_stats</code>
            <code>get_reading_signals</code>
            <code>record_reading_event</code>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="sources">
      <div class="wrap">
        <div class="section-head">
          <h2 class="section-title">Use your existing feeds and bookmarks.</h2>
          <p class="section-sub">Your logins stay on your iPhone. The app talks directly to your feed and bookmark servers, never through Bleedr Cloud.</p>
        </div>
        <div class="ledger-grid">
          <div class="ledger-col">
            <h3>9 Feed Sources</h3>
            <div class="ledger-group">
              <span class="ledger-group-label">Commercial Hosted</span>
              <ul class="ledger-items">
                <li>Feedbin</li>
                <li>Feedly</li>
                <li>BazQux Reader</li>
                <li>The Old Reader</li>
              </ul>
            </div>
            <div class="ledger-group">
              <span class="ledger-group-label">Self-Hosted</span>
              <ul class="ledger-items">
                <li>Miniflux</li>
                <li>FreshRSS</li>
                <li>Nextcloud News</li>
                <li>Tiny Tiny RSS</li>
              </ul>
            </div>
            <div class="ledger-group">
              <span class="ledger-group-label">No Server Needed</span>
              <ul class="ledger-items">
                <li>Local RSS 2.0, Atom, OPDS 1.2 &amp; OPML</li>
              </ul>
            </div>
          </div>
          <div class="ledger-col">
            <h3>8 Save-For-Later Targets</h3>
            <div class="ledger-group">
              <span class="ledger-group-label">Commercial Hosted</span>
              <ul class="ledger-items">
                <li>Readwise Reader</li>
                <li>Raindrop.io</li>
              </ul>
            </div>
            <div class="ledger-group">
              <span class="ledger-group-label">Self-Hosted</span>
              <ul class="ledger-items">
                <li>Karakeep</li>
                <li>Wallabag</li>
                <li>Readeck</li>
                <li>Linkwarden</li>
                <li>Miniflux Integrations</li>
              </ul>
            </div>
            <div class="ledger-group">
              <span class="ledger-group-label">No Server Needed</span>
              <ul class="ledger-items">
                <li>Native iOS Share Sheet</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="self-hosting">
      <div class="wrap selfhost-grid">
        <div>
          <h2 class="section-title">Why self-hosting?</h2>
          <p class="section-sub">You do not need a server to use Bleedr. Commercial services and local OPDS feeds work right out of the box. Self-hosting is there if you want full ownership of your feeds, bookmarks, and AI reading history.</p>
          <div class="selfhost-cta">
            <a class="text-link" href="${GITHUB_URL}">Browse the open-source server on GitHub ${ICONS.arrowUpRight}</a>
          </div>
        </div>
        <div class="selfhost-list">
          <div class="selfhost-item">
            <h3>Your reading list stays yours</h3>
            <p>Hosted apps shut down, raise prices, or drop API access. Running Miniflux, FreshRSS, or Karakeep on your own box keeps your feeds and saved links under your control.</p>
          </div>
          <div class="selfhost-item">
            <h3>No middleman between you and your feeds</h3>
            <p>Bleedr talks directly to your servers over LAN, Tailscale, or your own domain. Your feed URLs, API tokens, and bookmarks never touch Bleedr Cloud.</p>
          </div>
          <div class="selfhost-item">
            <h3>Run the MCP server yourself too</h3>
            <p>The AI taste server is open source. Point Bleedr at your own Node server or deploy your own Cloudflare Worker if you prefer not to use Bleedr Cloud.</p>
          </div>
          <div class="selfhost-item">
            <h3>Zero server required to start</h3>
            <p>Just want to read on your phone? Pick Local / OPDS and paste any RSS, Atom, OPDS, or OPML link. You can move to a self-hosted setup later whenever you want.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="pricing">
      <div class="wrap">
        <div class="section-head">
          <h2 class="section-title">Free to read. $1.99 once for MCP.</h2>
          <p class="section-sub">The RSS reader and self-hosted MCP syncing are free with no account and no ads. Pay once for managed 24/7 Cloud MCP, exports, and alternate app icons.</p>
        </div>
        <div class="pricing-grid">
          <div class="price-col">
            <div>
              <h3 class="price-name">Bleedr Reader</h3>
              <p class="price-figure">Free</p>
              <p class="price-term">Full iOS reader. No account, no tracking.</p>
              <ul class="check-list">
                <li>${ICONS.check}<span>Full swipe stack with undo</span></li>
                <li>${ICONS.check}<span>Native Reader View with Fetch Full and serif/sans toggle</span></li>
                <li>${ICONS.check}<span>All 9 feed sources &amp; all 8 save-for-later targets</span></li>
                <li>${ICONS.check}<span>Local RSS/Atom/OPDS feeds &amp; OPML import</span></li>
                <li>${ICONS.check}<span>Auto-sync to your own self-hosted open-source MCP server</span></li>
                <li>${ICONS.check}<span>On-device Taste Insights &amp; Classic app icon</span></li>
              </ul>
            </div>
            <a class="btn btn-secondary" href="${APP_STORE_URL}" target="_blank" rel="noopener">Download Free on the App Store</a>
          </div>
          <div class="price-col featured">
            <div>
              <h3 class="price-name">Bleedr AI</h3>
              <p class="price-figure">$1.99</p>
              <p class="price-term">One-time App Store purchase. No subscription.</p>
              <ul class="check-list">
                <li>${ICONS.check}<span>24/7 Cloud MCP URL at <code>bleedr.drukhal.dev</code></span></li>
                <li>${ICONS.check}<span>Verified with StoreKit 2 (anonymous transaction ID, no email)</span></li>
                <li>${ICONS.check}<span>Rotate your secret link anytime without losing history</span></li>
                <li>${ICONS.check}<span>Markdown &amp; raw JSONL taste profile exports</span></li>
                <li>${ICONS.check}<span>Editorial &amp; crimson Bleeding alternate app icons</span></li>
              </ul>
            </div>
            <a class="btn btn-orange" href="${APP_STORE_URL}" target="_blank" rel="noopener">Get Bleedr on the App Store</a>
          </div>
        </div>
        <div class="colophon" id="why-bleedr">
          <h3>Why &ldquo;Bleedr&rdquo;?</h3>
          <p>It&rsquo;s a nod to <strong>Blood</strong> (the language the app is written in) and print <strong>bleed</strong> (when ink runs past the edge of a page, like cards swiping off screen). There&rsquo;s also an optional crimson <strong>Bleeding</strong> app icon in Settings if you like the pun.</p>
        </div>
      </div>
    </section>

    <section class="closing-band" id="get-bleedr">
      <div class="wrap">
        <div class="closing-mark">${brandMarkSvg(60)}</div>
        <h2 class="closing-title">Try Bleedr on iOS.</h2>
        <p class="closing-sub">Bleedr is available now on the App Store for iPhone and iPad. Download it free, join TestFlight for early builds, or grab the source on GitHub.</p>
        <div class="closing-ctas">
          <a class="btn btn-orange" href="${APP_STORE_URL}" target="_blank" rel="noopener">Download on the App Store</a>
          <a class="btn btn-ghost-dark" href="${GITHUB_URL}" target="_blank" rel="noopener">View on GitHub</a>
        </div>
      </div>
    </section>
  </main>`

  return pageShell(
    'Bleedr: Swipe RSS Reader for iOS',
    'Swipe left to skip, right to save, or tap to read RSS and OPDS feeds on iOS. Optional $1.99 one-time unlock adds MCP syncing for your AI tools.',
    '/',
    body,
    CLIENT_SCRIPT
  )
}

export function privacyHtml() {
  const body = `
  <main class="doc-main">
    <div class="wrap-narrow">
      <h1 class="doc-title">Privacy Policy</h1>
      <p class="doc-updated">Last updated: December 2026</p>
      <p class="doc-lead">Bleedr is designed to keep your reading private. There are no ads, no third-party analytics SDKs, no tracking pixels, and no user accounts.</p>
      <section class="doc-section">
        <h2>1. Feed &amp; Bookmark Credentials</h2>
        <p>URLs, usernames, passwords, and API tokens for your feed sources (Miniflux, FreshRSS, Feedbin, Feedly, BazQux, The Old Reader, Nextcloud News, TT-RSS) and save-for-later services (Karakeep, Readwise, Raindrop, Wallabag, Readeck, Linkwarden) are stored locally on your device and sent directly to the service you configure. They are never sent to Bleedr Cloud. On iOS, optional iCloud Keychain sync keeps those credentials end-to-end encrypted across your own Apple devices via Apple&rsquo;s Keychain—still never touching Bleedr servers.</p>
      </section>
      <section class="doc-section">
        <h2>2. On-Device Core Features</h2>
        <p>Using Bleedr with Local RSS/Atom/OPDS feeds, Demo Mode, or any self-hosted server sends zero data to our servers. Your reading insights stay strictly on your device unless you explicitly enable MCP syncing.</p>
      </section>
      <section class="doc-section">
        <h2>3. Optional Bleedr Cloud MCP</h2>
        <p>If you purchase the optional <strong>Bleedr AI</strong> unlock and choose <strong>Bleedr Cloud</strong> mode:</p>
        <ul>
          <li><strong>Identity:</strong> We verify your Apple-signed StoreKit 2 transaction receipt and derive a private URL keyed solely by Apple's anonymous <code>originalTransactionId</code>. We never collect your name, email, or Apple Account.</li>
          <li><strong>Data stored:</strong> Your reading-taste signal events (article title, URL, domain, feed title, tags, action type, read percentage, dwell time, and timestamp) are stored in an isolated per-user database on Cloudflare D1.</li>
          <li><strong>Retention &amp; cap:</strong> History is automatically pruned to the most recent <code>2,000</code> events per user.</li>
          <li><strong>Security &amp; rotation:</strong> Only a SHA-256 hash of your secret URL token is stored. You can rotate your secret MCP URL anytime in <strong>Settings &rarr; Bleedr Cloud &rarr; Rotate Secret Link</strong>, which immediately invalidates the old URL.</li>
          <li><strong>Self-hosted alternative:</strong> You can switch to <strong>Self-Hosted</strong> mode anytime and run your own copy of the open-source Bleedr MCP server.</li>
        </ul>
      </section>
      <section class="doc-section">
        <h2>4. Data Deletion &amp; Contact</h2>
        <p>You can clear local reading history anytime in <strong>Insights &rarr; Clear</strong>. To request deletion of your Bleedr Cloud MCP data or ask a privacy question, email <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> or open a request on our <a href="${GITHUB_URL}/issues">GitHub Support tracker</a>.</p>
      </section>
    </div>
  </main>`

  return pageShell(
    'Privacy Policy — Bleedr',
    'Bleedr privacy policy: local credentials, no ads or analytics, and anonymous StoreKit 2 verification for optional Cloud MCP.',
    '/privacy',
    body
  )
}

export function supportHtml() {
  const body = `
  <main class="doc-main">
    <div class="wrap-narrow">
      <h1 class="doc-title">Bleedr Support</h1>
      <p class="doc-updated">Help, setup &amp; troubleshooting</p>
      <p class="doc-lead">Everything you need to connect feeds, set up MCP for your AI agents, and manage purchases.</p>
      <section class="doc-section">
        <h2>Quick Start (No Server Required)</h2>
        <ol>
          <li>Open <strong>Settings &rarr; Feed Source</strong> and select <strong>Local / OPDS</strong>.</li>
          <li>Tap <strong>Add Starter OPDS &amp; RSS Feeds</strong>, add any RSS/Atom/OPDS URL, or paste OPML XML.</li>
          <li>Tap <strong>Save &amp; Load Stack</strong> to start swiping immediately.</li>
        </ol>
        <p>You can also try the built-in <strong>Open Demo Stack</strong> button at the bottom of Settings (demo swipes are never logged to your taste profile).</p>
      </section>
      <section class="doc-section">
        <h2>Connecting Bleedr Cloud MCP</h2>
        <ol>
          <li>Unlock <strong>Bleedr AI</strong> once via the App Store (or tap <strong>Restore Purchases</strong> on a new device).</li>
          <li>In <strong>Settings &rarr; Usage Data Stack &rarr; Bleedr Cloud</strong>, tap <strong>Copy MCP URL</strong> (for claude.ai or ChatGPT Connectors) or <strong>Copy JSON</strong> (for Claude Desktop, Cursor, Claude Code, or Antigravity).</li>
          <li>If your URL is ever leaked, tap <strong>Rotate Secret Link</strong> — the old URL stops working immediately while your reading history stays intact.</li>
        </ol>
      </section>
      <section class="doc-section">
        <h2>Self-Hosted &amp; Troubleshooting</h2>
        <ul>
          <li><strong>Google Reader API (FreshRSS):</strong> Enable API access in FreshRSS and set a separate API password under <em>Profile &rarr; API Password</em>.</li>
          <li><strong>Tiny Tiny RSS:</strong> Enable external API access in TT-RSS <em>Preferences</em>.</li>
          <li><strong>Wallabag:</strong> Create an OAuth2 client in <em>API Clients Management</em> and enter the Client ID, Client Secret, username, and password.</li>
          <li><strong>Restore Purchases:</strong> Available in both the Paywall Sheet and <strong>Settings &rarr; Bleedr AI</strong>.</li>
        </ul>
        <p>Need help, found a bug, or want to request data deletion? Email <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> or open an issue at <a href="${GITHUB_URL}/issues">github.com/Dukko/bleedr/issues</a>.</p>
      </section>
    </div>
  </main>`

  return pageShell(
    'Support — Bleedr',
    'Set up Bleedr feeds, connect Bleedr Cloud MCP, restore purchases, or reach support.',
    '/support',
    body
  )
}
