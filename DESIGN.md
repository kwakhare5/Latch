# DESIGN.md — Design System (Light Muesli)

Single source of truth for `web/app/globals.css` tokens, typography, spacing, and controls.

---

## 1. Colors
| Token | Value | Usage |
|---|---|---|
| `--color-bg` | `#fbfbfa` | Page canvas |
| `--color-surface-card` | `#ffffff` | Cards, panels, inputs |
| `--color-surface-muted` | `#f3f2f0` | Soft backdrops, table headers, tab rails |
| `--color-surface-neutral` | `#f3f2f0` | Secondary neutral controls |
| `--color-surface-hover` | `#eae8e4` | Hover state |
| `--color-surface-active` | `#e2dfd9` | Active state |
| `--color-ink-strong` | `#141413` | Headings, primary buttons, strong labels |
| `--color-ink` | `#1f1f1d` | Body UI, nav links |
| `--color-ink-muted` | `#666560` | Subheadlines, descriptions |
| `--color-ink-subtle` | `#8a8882` | Captions, metadata |
| `--color-ink-disabled` | `#aba9a3` | Disabled controls |
| `--color-border-subtle` | `#efede9` | Row dividers |
| `--color-border-base` | `#e7e5e4` | Card and control borders |
| `--color-border-hover` | `#d6d3d1` | Hover borders |
| `--color-brand` | `#ff6900` | Warm orange accent |
| `--color-brand-subtle` | `#fff2e8` | Soft orange tint |
| `--color-status-success` | `#15803d` | Booked / verified |
| `--color-status-success-soft` | `#e8f5ec` | Success badge fill |
| `--color-status-warning` | `#c2410c` | Checking / Awaiting payment / Needs you |
| `--color-status-warning-soft` | `#fff2e8` | Warning badge fill |
| `--color-status-error` | `#dc2626` | Failed / errors |

---

## 2. Typography
- **Sans:** `Inter` (`400–700`, `--font-inter`)
- **Serif:** `Literata` (`400–700`, `--font-literata`, wordmark & headings)
- **Mono:** `ui-monospace, "SFMono-Regular", "Menlo", monospace`
- **Scale classes (`globals.css`):**
  - `.text-display` — `2.125rem` (`34px`) → `2.75rem` (`44px`, `sm`) → `3.25rem` (`52px`, `lg`), serif
  - `.text-heading` — `2rem` (`32px`) → `3rem` (`48px`, `lg`), serif
  - `.text-deck` — `1.0625rem` (`17px`), muted ink
  - `.text-body` — `0.9375rem` (`15px`), muted ink

---

## 3. Layout & Spacing
- **Containers:** `.container-content` / `.container-wide` (`72rem` / `1152px`), `.container-reader` (`680px`), horizontal padding `1.5rem` (`24px`)
- **Section rhythm:** `.section-space` (`4rem` / `64px` vertical padding)
- **Radii:** `10px` buttons/inputs, `14px`–`24px` cards/panels, `9999px` badges & tab pills

---

## 4. Controls
- `.btn-primary` — `height: 44px`, `0 22px`, `rounded-[10px]`, `#141413` fill, white text
- `.btn-secondary` — `height: 44px`, `0 22px`, `rounded-[10px]`, white fill, `#e7e5e4` border, `#141413` text
- `.btn-sm` — `height: 36px`, `0 16px`, `rounded-[10px]`, `#141413` fill, white text
