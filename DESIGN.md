# DESIGN.md — Visual System & UI Direction

Single source of truth for Latch's SaaS Next.js UI tokens, typography, spacing, and locked copy (`web/app/globals.css`).

---

## 1. Routes
- `/` — Overview (split hero + live Postgres panel, 3 booking failure modes, interactive Fault Lab, 4-step pipeline, closing CTA)
- `/book` — Search, venue cards, slot picker, free booking (Paid UPI disabled until Phase 4)
- `/ledger` — Permanent Action history (0 provider calls on load, manual Check Status)
- `/proof` — Live SQL proof metrics (`Stub Demo` / `Real Dineout` toggle) + 3-card Fault Lab

## 2. Color tokens (`web/app/globals.css` `@theme`)
### Slate SaaS base + Cobalt accent
| Token | Hex | Purpose |
|---|---|---|
| `--color-bg` | `#f8fafc` | Page canvas |
| `--color-panel` | `#ffffff` | Elevated cards, header, footer |
| `--color-surface` | `#f1f5f9` | Muted panels, table headers, chips |
| `--color-surface-hover` | `#e2e8f0` | Hover surface |
| `--color-border` | `#e2e8f0` | Crisp hairlines |
| `--color-ink` | `#0f172a` | Primary ink, dark closing band |
| `--color-ink-muted` | `#475569` | Secondary copy |
| `--color-ink-subtle` | `#64748b` | Labels, metadata |
| `--color-accent` | `#2563eb` | Primary CTA, active nav |
| `--color-accent-hover` | `#1d4ed8` | Primary CTA hover |
| `--color-accent-soft` | `#eff6ff` | Active nav / highlight tint |

### Semantic accents
| Group | Primary | Soft bg | Border | Text on soft | Dot | Meaning |
|---|---|---|---|---|---|---|
| `ok` | `#15803d` | `#ecfdf5` | `#a7f3d0` | `#064e3b` | `#10b981` | `confirmed`, Stub Mode |
| `warn` | `#b45309` | `#fffbeb` | `#fde68a` | `#78350f` | `#f59e0b` | `unknown`, `needs_human` |
| `danger` | `#b91c1c` | `#fef2f2` | `#fecaca` | `#7f1d1d` | `#ef4444` | `failed`, errors, Offline |
| `info` | `#1d4ed8` | `#eff6ff` | `#bfdbfe` | `#1e3a8a` | `#3b82f6` | `pending`, Live Mode, blocked count |

## 3. Typography, spacing & radii
- **Font:** `Manrope` (`400–800`) for UI; system mono only for IDs, keys, and state names.
- **Scale:** `hero` (`text-4xl sm:text-5xl`), `h1` (`text-4xl`), `h2` (`text-2xl sm:text-3xl`), `h3` (`text-lg`), `body` (`text-base` / `text-sm`), `xs` (`text-xs`).
- **Numbers:** `tabular-nums` on every metric, count, and timestamp.
- **Container:** `max-w-[1200px] mx-auto px-5 sm:px-8`.
- **Rhythm:** page `py-12`, section `py-16`, card `p-6`, grid `gap-4`.
- **Radii:** `rounded-2xl` (cards, panels, tables), `rounded-lg` (buttons, nav links, controls), `rounded-full` (status pills and mode dot badges).

## 4. Locked state strings
- **`confirmed`:** `"✓ Confirmed"` + `orderId`
- **`unknown`:** `"Checking — don't book again."`
- **`needs_human`:** `"Check Swiggy app or call 080-67466729."`
- **`failed`:** `"Failed"` + short reason
- **Duplicate blocked:** `"Duplicate blocked. Showing your first booking."`
