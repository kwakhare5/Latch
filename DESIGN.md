# DESIGN.md — Visual System & UI Direction

Visual tokens and interaction rules for Latch's 3 server-rendered HTML/CSS views (no React, no build step).

---

## 1. Visual direction
- **Product surface:** Lightweight local booking guard + audit ledger (3 views: Book, Ledger, Proof & Demo).
- **Tone & density:** Clean light minimal, high-clarity status workspace. Every state must be unmistakable at a glance—never show a green tick without `confirmed`.
- **Reference bar:** Plain semantic HTML + minimal custom CSS; fast to load, easy to read on desktop and mobile.

## 2. Color tokens
| Token | Value | Purpose |
|---|---|---|
| `--bg` | `#ffffff` | Page background |
| `--surface` | `#f8fafc` | Cards, panels, table header |
| `--border` | `#e2e8f0` | Hairlines and dividers |
| `--text` | `#0f172a` | Primary copy and headings |
| `--text-muted` | `#475569` | Secondary labels and hints |
| `--accent` | `#1d4ed8` | Primary action button and focus ring |
| `--confirmed` | `#15803d` | `confirmed` status only (green tick + `orderId`) |
| `--unknown` | `#b45309` | `unknown` / `pending` / `needs_human` warning |
| `--danger` | `#b91c1c` | `failed` status and error banners |

## 3. Typography & spacing
- **Fonts:** system sans (`system-ui, -apple-system, sans-serif`) for UI copy; monospace (`ui-monospace, SFMono-Regular, monospace`) for `idempotency_key`, `vendor_order_id`, and `cart_key`.
- **Scale:** `h1` -> `h2` -> `h3` -> `body` (15px) -> `small` (13px); never skip heading levels.
- **Icons:** Simple inline SVG/Unicode symbols only (no icon library dependency).

## 4. Interaction & state rules
- Cover empty, loading, no slots (with nearby time shifts), `confirmed`, pending payment, `unknown` (*"Checking with Swiggy—do not book again"*), `needs_human` (Swiggy app / `080-67466729`), and `failed` states.
- Use native `<button>`/`<a>` with visible focus ring; verify readable layout from `320px` mobile to `1440px` desktop.
- View 3 includes a clear toggle between `Stub Demo` and `Real Dineout` metrics.
