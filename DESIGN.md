# Bleedr Design System

Bleedr pairs a warm editorial paper reading surface with deep obsidian showcase bands drawn from the default **Dark Glass** stacked-card RSS icon (`assets/icon.png`). Both the native iOS app (`src/look.blood`) and the marketing site (`cloudflare/src/pages.js`) share the exact same color tokens and gesture semantics.

## Color Tokens

### Reading & Page Surfaces (Light / Dark)
| Role | Light (Paper) | Dark (Obsidian) | Usage |
|---|---|---|---|
| `paper` | `#F7F5F0` | `#0E0F12` | Primary page and Reader View ground |
| `surface` | `#FFFFFF` | `#181A20` | Article cards, controls, pricing column |
| `surface_alt` | `#EFECE4` | `#22252D` | Feed pills, tags, secondary buttons |
| `ink` | `#18181B` | `#F4F4F5` | Primary headings and body copy |
| `muted` | `#5C6370` (web) / `#6B7280` (iOS) | `#9CA3AF` | Metadata, captions, secondary links |
| `line` | `#E5E2DA` | `#2A2D36` | Hairline borders and ledger dividers |

### Obsidian Showcase Bands (Marketing Web)
- Ground: `#0E1017`
- Surface: `#151923`
- Hairline border: `#262C3B`
- Primary ink: `#F4F4F6`
- Muted ink: `#9CA3AF`
- Brand icon accent (from `assets/icon.png`): `#FF6B2B` (orange RSS waves)

### Semantic Gesture Hues
| Gesture | Weight | Light | Dark |
|---|---|---|---|
| Skip (left) | `-1` | `#DC2626` | `#F87171` |
| Save (right) | `+3` (`+4` with read) | `#059669` | `#34D399` |
| Reader (up / tap) | `+2` (`>=25%`) | `#4F46E5` | `#818CF8` |
| Demo / Amber | — | `#D97706` | `#FBBF24` |

## Typography

### Native iOS (`src/*.blood`)
- **UI & Chrome:** System SF Pro (`weight: .Bold` / `.Semibold` / `.Medium`)
- **Article Headlines & Reader Body:** Native Serif (`font: .Serif`)
- **Numbers:** Tabular numerals (`tabular: true`) on counters, read percentages, and affinity scores

### Marketing Web (`cloudflare/src/pages.js`)
- **Display & UI:** `Bricolage Grotesque` (600, 700, 800) — tight tracking (`-0.038em` hero, `-0.032em` sections)
- **Article Headlines & Reader Mockups:** `Source Serif 4` (600, 700, italic)
- **Code, Endpoints & Signal Weights:** `JetBrains Mono` (400, 500) strictly for MCP config, URLs, and numeric weights

## Layout & Hardware Frames
- Max content width: `1240px` (`780px` on `/privacy` and `/support`).
- Hero iPhone 17 Pro frame: `318px × 648px`, `50px` outer bezel radius, `41px` screen radius, titanium gradient bezel, Dynamic Island (`92px × 25px`), `9:41` status bar, home indicator.
- Showcase gallery frames: 4-up grid above `1080px` (`max-width: 286px × 586px`, `44px` outer radius); single tab-switched frame at `<= 1080px`.
- Drop-in real iOS PNG screenshots via `SCREENSHOT_BASE_URL` (or `SCREENSHOT_DECK_URL`, `SCREENSHOT_READER_URL`, `SCREENSHOT_INSIGHTS_URL`, `SCREENSHOT_SETTINGS_URL`); interactive/native previews remain as automatic fallback.

## Craft Guardrails
- No eyebrow/kicker badges above headings.
- No gradient text.
- No section numbering unless sequence carries meaning.
- No generic 3-column icon-card grids or nested card borders.
- Inline SVG icons in one consistent stroke (`stroke-width="2"`, round caps/joins) instead of emoji or unicode stand-ins.
- Respect `prefers-color-scheme` and `prefers-reduced-motion: reduce`.
