"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertBanner } from "@/components/AlertBanner";
import { apiFetch, type ActionItem, type Restaurant, type Slot } from "@/lib/api";

export default function BookPage() {
  const [q, setQ] = useState("Indiranagar");
  const [date, setDate] = useState("");
  const [guests, setGuests] = useState(2);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [userId, setUserId] = useState("demo_user");
  const [selected, setSelected] = useState<Restaurant | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [booking, setBooking] = useState<ActionItem | null>(null);
  const [deduplicated, setDeduplicated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function search(query: string) {
    setError(null);
    try {
      const data = await apiFetch<{
        user_id: string;
        restaurants: Restaurant[];
      }>(`/api/restaurants?q=${encodeURIComponent(query)}`);
      setUserId(data.user_id);
      setRestaurants(data.restaurants);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Backend offline.");
    }
  }

  useEffect(() => {
    setDate(new Date().toISOString().slice(0, 10));
    void search("Indiranagar");
  }, []);

  async function loadSlots(r: Restaurant) {
    setSelected(r);
    setSlots([]);
    setError(null);
    try {
      const data = await apiFetch<{ restaurant: Restaurant; slots: Slot[] }>(
        `/api/restaurants/${encodeURIComponent(r.id)}/slots?date=${encodeURIComponent(
          date
        )}&guests=${guests}`
      );
      setSlots(data.slots);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load slots.");
    }
  }

  async function bookSlot(slot: Slot) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const data = await apiFetch<{ action: ActionItem; deduplicated: boolean }>(
        "/api/book",
        {
          method: "POST",
          body: JSON.stringify({
            restaurant_id: selected.id,
            date,
            slot_time: slot.time,
            guests,
          }),
        }
      );
      setBooking(data.action);
      setDeduplicated(data.deduplicated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold tracking-[-0.04em] text-ink">
            Book
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            As <span className="font-mono text-xs text-ink">{userId}</span>
          </p>
        </div>
        <Link
          href="/ledger"
          className="rounded-full border border-border bg-bg px-5 py-2 text-sm font-semibold text-ink transition hover:bg-surface"
        >
          Ledger →
        </Link>
      </div>

      {booking && booking.status === "confirmed" && (
        <AlertBanner level="confirmed">
          <strong>✓ Confirmed</strong>
          {deduplicated && " · Duplicate blocked. Showing your first booking."}
          {" · "}
          <span className="font-mono text-xs">{booking.vendor_order_id || "n/a"}</span>
          {" · "}
          <Link href="/ledger" className="underline">
            Ledger
          </Link>
        </AlertBanner>
      )}

      {booking && (booking.status === "unknown" || booking.status === "pending") && (
        <AlertBanner level="unknown">
          <strong>Checking — don&apos;t book again.</strong>{" "}
          {booking.needs_human
            ? "Check Swiggy app or call 080-67466729."
            : booking.vendor_order_id
              ? `Order ID: ${booking.vendor_order_id}.`
              : ""}{" "}
          <Link href="/ledger" className="underline">
            Ledger
          </Link>
        </AlertBanner>
      )}

      {booking && booking.status === "failed" && (
        <AlertBanner level="failed">
          <strong>Failed</strong> ·{" "}
          {booking.failure_reason || "The provider rejected the request."}
        </AlertBanner>
      )}

      {error && <AlertBanner level="failed">{error}</AlertBanner>}

      <form
        className="mb-8 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-panel p-4 shadow-xs"
        onSubmit={(e) => {
          e.preventDefault();
          void search(q);
        }}
      >
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search area or venue..."
          aria-label="Area or venue"
          className="min-w-[200px] flex-1 rounded-full border border-border bg-bg px-5 py-2.5 text-sm font-medium text-ink outline-none focus:border-ink"
          required
        />
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Date"
          className="rounded-full border border-border bg-bg px-4 py-2.5 text-sm font-medium text-ink outline-none focus:border-ink"
          required
        />
        <input
          type="number"
          min={1}
          max={12}
          value={guests}
          onChange={(e) => setGuests(Number(e.target.value))}
          aria-label="Guests"
          className="w-24 rounded-full border border-border bg-bg px-4 py-2.5 text-sm font-medium text-ink outline-none focus:border-ink"
          required
        />
        <button
          type="submit"
          className="rounded-lg bg-accent px-6 py-2.5 text-sm font-semibold text-panel transition hover:bg-accent-hover"
        >
          Search
        </button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {restaurants.map((r) => (
          <article
            key={r.id}
            className="flex flex-col justify-between gap-6 rounded-2xl border border-border bg-panel p-6 shadow-xs transition hover:border-accent-border"
          >
            <div>
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ink text-sm font-extrabold text-bg">
                  {r.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-lg font-bold tracking-[-0.02em] text-ink">
                    {r.name}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {r.area} · {r.cuisine}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 tabular-nums">
                <span className="rounded-full bg-bg px-3 py-1 text-xs font-semibold text-ink">
                  {r.rating}★
                </span>
                {r.cost_for_two && (
                  <span className="rounded-full bg-bg px-3 py-1 text-xs font-semibold text-ink-muted">
                    ₹{r.cost_for_two} for two
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadSlots(r)}
              className="w-full rounded-lg border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-accent hover:text-panel"
            >
              View slots
            </button>
          </article>
        ))}
      </div>

      {selected && (
        <section className="mt-8 rounded-2xl border border-border bg-panel p-6 shadow-xs">
          <h2 className="text-lg font-bold tracking-[-0.02em] text-ink">
            {selected.name}
          </h2>
          <p className="mt-1 text-sm text-ink-muted tabular-nums">
            {date} · {guests} guests
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {slots.map((slot) =>
              slot.deal_id ? (
                <button
                  key={`${slot.time}-${slot.deal_id}`}
                  type="button"
                  disabled
                  className="cursor-not-allowed rounded-full border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-ink-subtle"
                >
                  {slot.time} · {slot.label} (Phase 4)
                </button>
              ) : (
                <button
                  key={slot.time}
                  type="button"
                  disabled={busy}
                  onClick={() => void bookSlot(slot)}
                  className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-panel transition hover:bg-accent-hover disabled:opacity-50"
                >
                  Book {slot.time}
                </button>
              )
            )}
          </div>
        </section>
      )}
    </div>
  );
}
