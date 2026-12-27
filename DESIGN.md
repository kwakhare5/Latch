# DESIGN.md — Visual System & UI Direction

Visual tokens, typography, copy, and interaction rules for Latch's 4 server-rendered HTML/CSS views (no React, no build step).

---

## 1. Visual direction & routes
- **Tone:** YC-clean, light, calm, high-clarity reliability workspace. Short 3–6 word headlines, 1-sentence descriptions, zero buzzwords.
- **4 routes:**
  - `/` — **Landing Page** (Hero, 2 MCP Problems, How It Works SVG flow, Live Proof Strip from SQL)
  - `/book` — **Book** (manual search, slots, free booking via Guard; Paid UPI disabled until Phase 4)
  - `/ledger` — **Ledger** (permanent history, 0 provider calls on load, manual Check Status)
  - `/proof` — **Proof & Demo** (`Stub Demo` / `Real Dineout` toggle + 3 Stub-locked demo buttons)
- **Brand mark:** Tiny geometric latch/lock inline SVG beside **Latch** in header; minimal 1-line footer on all views.

## 2. Color tokens
| Token | Value | Purpose |
|---|---|---|
| `--bg` | `#ffffff` | Page background |
| `--surface` | `#f8fafc` | Cards, panels, table header |
| `--border` | `#e2e8f0` | Hairlines and dividers |
| `--text` | `#0f172a` | Primary copy and headings |
| `--text-muted` | `#475569` | Secondary labels and hints |
| `--accent` | `#1d4ed8` | Primary CTA button, active nav, focus ring |
| `--accent-hover` | `#1e40af` | Primary button hover |
| `--confirmed` | `#15803d` | `confirmed` status only (green tick + `orderId`) |
| `--unknown` | `#b45309` | `unknown` / `pending` / `needs_human` warning |
| `--danger` | `#b91c1c` | `failed` status and error banners |

## 3. Typography & spacing
- **UI font:** `Manrope` (`400, 500, 600, 700` via Google Fonts) with `system-ui, -apple-system, sans-serif` fallback.
- **Monospace font:** `ui-monospace, SFMono-Regular, monospace` strictly for `idempotency_key`, `vendor_order_id`, and `cart_key`.
- **Scale:** Hero `44px` (mobile `32px`) -> `h1` `28px` -> `h2` `20px` -> `h3` `16px` -> `body` `15px` -> `small` `13px`.
- **Icons:** Inline SVGs / Unicode symbols only (no icon library dependency).

## 4. Locked copy & state strings
- **Hero headline:** `"Book once. Never twice."`
- **Hero subcopy:** `"MCP agents double-book and lose receipts. Latch puts an exactly-once Guard, permanent Ledger, and automatic Settler in front of Swiggy Dineout."`
- **`confirmed`:** `"✓ Confirmed"` + `orderId` (never show a green tick without `confirmed`)
- **`unknown`:** `"Checking — don't book again."`
- **`needs_human`:** `"Check Swiggy app or call 080-67466729."`
- **`failed`:** `"Failed"` + short reason
- **Duplicate blocked:** `"Duplicate blocked. Showing your first booking."`
- Readable layout from `320px` mobile to `1440px` desktop; native `<button>`/`<a>` with visible focus ring.
