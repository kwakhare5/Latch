# DESIGN.md — Design System (Tatami Light + Latch Mark)

Single source of truth for `web/app/globals.css` tokens, typography, spacing, radii, and elevation.

---

## 1. Colors
| Token | Value | Usage |
|---|---|---|
| `--color-bg` | `#ffffff` | Page canvas, cards, sticky header |
| `--color-surface-muted` | `#f9f9f8` | Soft section backdrops, sidebars, table headers |
| `--color-surface-neutral` | `#f6f5f4` | Secondary buttons, chips, neutral cards |
| `--color-surface-hover` | `#ebe9e6` | Subtle active list/nav states |
| `--color-surface-active` | `#dfdcd9` | Secondary button hover |
| `--color-ink-strong` | `rgba(0,0,0,0.95)` | Headings, primary titles |
| `--color-ink` | `rgba(0,0,0,0.90)` | Body UI, nav links |
| `--color-ink-muted` | `rgba(0,0,0,0.54)` | Subheadlines, descriptions, captions |
| `--color-ink-subtle` | `rgba(0,0,0,0.42)` | Uppercase labels, metadata |
| `--color-ink-disabled` | `rgba(0,0,0,0.30)` | Disabled controls |
| `--color-border-subtle` | `rgba(0,0,0,0.06)` | Dividers, header/footer separators |
| `--color-border-base` | `rgba(0,0,0,0.10)` | Card & control borders |
| `--color-border-hover` | `rgba(0,0,0,0.20)` | Interactive hover borders |
| `--color-brand-amber` | `#f59e0b` | Logo primary stroke (`web/app/icon.svg`) |
| `--color-brand-orange` | `#ea580c` | Logo secondary stroke (`web/app/icon.svg`) |
| `--color-status-success` | `#14832b` | Verified / synced states |
| `--color-status-warning` | `#a65300` | In-review badges |
| `--color-status-error` | `#f64932` | Errors |

---

## 2. Typography
- **Sans:** `Inter` (`400–700`, optical `lnum` + `ss01`)
- **Serif:** `Literata` (`400–700`, wordmark & editorial headings)
- **Scale classes (`globals.css`):**
  - `.text-display` — `40px` → `64px` (`sm`), `-0.033em`
  - `.text-heading` — `28px` → `44px` (`sm`), `-0.03em`
  - `.text-deck` — `16px` → `18px` (`sm`), muted ink
  - `.text-feature-title` — `17px`, weight `500`
  - `.text-body` — `16px`, weight `400`, muted ink

---

## 3. Layout, Spacing & Radii
- **Header height:** `64px` (`--spacing-header`)
- **Containers:** `.container-wide` (`1320px`), `.container-content` (`1240px`), horizontal padding `16px` → `24px` (`sm`) → `32px` (`lg`)
- **Section rhythm:** `.section-space` (`64px` vertical mobile, `96px` desktop)
- **Card padding:** `p-6` (`24px`) default, `p-8` / `p-10` inside large hero/diagram frames
- **Grid gap:** `gap-8 md:gap-10` for 3-column feature rows, `gap-6` for carousels
- **Radii:** `4px` icons, `8px` list items/nav links, `12px` cards/windows/popovers, `16px` large section panels, `9999px` pill buttons & badges

---

## 4. Controls
- `.btn-primary` — `min-h: 44px`, `8px 24px`, `16px`, black pill, white text
- `.btn-secondary` — `min-h: 44px`, `8px 24px`, `16px`, `#f6f5f4` pill, black text
- `.btn-sm` — `h: 34px`, `0 16px`, `14px`, pill CTA for sticky header
