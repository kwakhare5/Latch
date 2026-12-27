# DESIGN.md — Visual System & UI Direction

Visual tokens, typography, copy, motion, and interaction rules for Latch's 4 server-rendered HTML/CSS views (no React, no build step).

---

## 1. Visual direction & routes
- **Tone:** Funded YC dev-tool website — rich `#fafafa` light canvas with subtle dot-grid backdrop, deep `#09090b` ink, elevated white cards with layered shadows, and **bold dark `#0b0f19` showcase bands** for the Guard trace & Live Proof strip.
- **4 routes:**
  - `/` — **Landing Page** (Split Hero + dark Guard trace card, 2 MCP Problems, Animated SVG Flow, Dark Live Proof Strip, 3 Fault Lab teaser)
  - `/book` — **Book** (search, elevated restaurant cards with geometric monogram tiles, slot picker, Paid UPI disabled until Phase 4)
  - `/ledger` — **Ledger** (permanent history, summary bar, 0 provider calls on load, manual Check Status)
  - `/proof` — **Proof & Demo** (`Stub Demo` / `Real Dineout` toggle, dark metric strip, 3-card Fault Lab)
- **Brand mark:** Tiny geometric latch/lock inline SVG beside **Latch**; minimal 1-line footer on all views.

## 2. Color tokens
| Token | Value | Purpose |
|---|---|---|
| `--bg` | `#fafafa` | Page canvas (with subtle `#e4e4e7` dot grid on hero) |
| `--surface` | `#ffffff` | Elevated cards and panels |
| `--surface-muted` | `#f4f4f5` | Secondary chips and table header |
| `--border` | `#e4e4e7` | Crisp hairlines |
| `--ink` | `#09090b` | Primary headings and body |
| `--ink-muted` | `#52525b` | Secondary copy |
| `--dark-bg` | `#0b0f19` | Showcase bands & Guard trace card |
| `--dark-surface` | `#111827` | Cards inside dark bands |
| `--dark-border` | `rgba(255,255,255,0.1)` | Hairlines inside dark bands |
| `--accent` | `#2563eb` | Primary CTA, active nav, focus ring |
| `--confirmed` | `#16a34a` | `confirmed` status only (green tick + `orderId`) |
| `--unknown` | `#d97706` | `unknown` / `pending` / `needs_human` warning |
| `--danger` | `#dc2626` | `failed` status and error banners |

## 3. Typography & motion
- **UI font:** `Manrope` (`400, 500, 600, 700, 800` via Google Fonts) with `system-ui, sans-serif` fallback.
- **Scale:** Hero `clamp(36px, 5.5vw, 58px)` (`-0.04em` tracking) -> `h1` `32px` -> `h2` `24px` -> `h3` `17px` -> `body` `15px`.
- **Numbers:** `font-variant-numeric: tabular-nums` on every metric, count, and timestamp.
- **Monospace:** `ui-monospace, SFMono-Regular, monospace` for `idempotency_key`, `vendor_order_id`, and `cart_key`.
- **Motion (pure CSS):** Hero fade-up, pulsing live status dot, animated dashed SVG flow line, subtle card hover lift.

## 4. Locked copy & state strings
- **Hero headline:** `"Book once. Never twice."`
- **Hero subcopy:** `"MCP agents double-book and lose receipts. Latch puts an exactly-once Guard, permanent Ledger, and automatic Settler in front of Swiggy Dineout."`
- **`confirmed`:** `"✓ Confirmed"` + `orderId` (never show a green tick without `confirmed`)
- **`unknown`:** `"Checking — don't book again."`
- **`needs_human`:** `"Check Swiggy app or call 080-67466729."`
- **`failed`:** `"Failed"` + short reason
- **Duplicate blocked:** `"Duplicate blocked. Showing your first booking."`
