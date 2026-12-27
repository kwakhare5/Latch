# DESIGN.md — Visual System & UI Direction

Single source of truth for Latch's Next.js UI tokens, typography, spacing, and locked copy (`web/app/globals.css`).

---

## 1. Routes
- `/` — Overview (hero, Guard/Ledger/Settler cards, live Postgres proof, flow diagram, Fault Lab CTA)
- `/book` — Search, venue cards, slot picker, free booking (Paid UPI disabled until Phase 4)
- `/ledger` — Permanent Action history (0 provider calls on load, manual Check Status)
- `/proof` — Live SQL proof metrics (`Stub Demo` / `Real Dineout` toggle) + 3-card Fault Lab

## 2. Color tokens (`web/app/globals.css` `@theme`)
### Monochrome base
| Token | Hex | Purpose |
|---|---|---|
| `--color-bg` | `#ffffff` | Page canvas, inputs, primary inverse text |
| `--color-surface` | `#f5f5f5` | Muted cards, pills, table headers |
| `--color-surface-hover` | `#ebebeb` | Hover surface |
| `--color-border` | `#e5e5e5` | Hairlines and dividers |
| `--color-ink` | `#0d0d0d` | Primary ink, dark cards, primary buttons |
| `--color-ink-muted` | `#525252` | Secondary copy |
| `--color-ink-subtle` | `#737373` | Captions, table headers, labels |
| `--color-ink-inverse` | `#a3a3a3` | Muted text on dark cards |
| `--color-inverse-border` | `#262626` | Borders on dark cards |

### Semantic accents (harmonized 700 / 50 / 200 / 900 / 500 scale)
| Group | Primary | Soft bg | Border | Text on soft | Dot | Meaning |
|---|---|---|---|---|---|---|
| `ok` | `#15803d` | `#ecfdf5` | `#a7f3d0` | `#064e3b` | `#10b981` | `confirmed`, Stub Mode |
| `warn` | `#b45309` | `#fffbeb` | `#fde68a` | `#78350f` | `#f59e0b` | `unknown`, `needs_human` |
| `danger` | `#b91c1c` | `#fef2f2` | `#fecaca` | `#7f1d1d` | `#ef4444` | `failed`, errors, Offline |
| `info` | `#1d4ed8` | `#eff6ff` | `#bfdbfe` | `#1e3a8a` | `#3b82f6` | `pending`, Live Mode, blocked count |

## 3. Typography, spacing & radii
- **Font:** `Manrope` (`400–800`) for UI; system monospace only for IDs/keys/statuses.
- **Scale (7 steps):** `hero` (`text-5xl sm:text-7xl`), `h1` (`text-4xl`), `h2` (`text-2xl sm:text-3xl`), `h3` (`text-lg`), `body` (`text-base` / `text-sm`), `xs` (`text-xs`).
- **Numbers:** `tabular-nums` on every metric, count, and timestamp.
- **Container:** `max-w-[1200px] mx-auto px-5 sm:px-8`.
- **Rhythm:** page `py-12`, section `py-16`, card `p-6`, grid `gap-4`.
- **Radii (2 only):** `rounded-2xl` (cards, panels, tables) and `rounded-full` (buttons, inputs, pills, badges).

## 4. Locked state strings
- **`confirmed`:** `"✓ Confirmed"` + `orderId`
- **`unknown`:** `"Checking — don't book again."`
- **`needs_human`:** `"Check Swiggy app or call 080-67466729."`
- **`failed`:** `"Failed"` + short reason
- **Duplicate blocked:** `"Duplicate blocked. Showing your first booking."`
