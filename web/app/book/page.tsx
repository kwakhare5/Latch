"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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
      setError(
        err instanceof Error
          ? err.message
          : "Could not reach local FastAPI backend on port 8000."
      );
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
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-950">
            Book a Table
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Signed in as <span className="font-mono text-xs">{userId}</span>
          </p>
        </div>
        <Link
          href="/ledger"
          className="rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-bold text-zinc-900 shadow-xs transition hover:bg-zinc-50"
        >
          View Ledger &rarr;
        </Link>
      </div>

      {booking && booking.status === "confirmed" && (
        <div
          role="status"
          className="mb-6 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <strong>&#10003; Confirmed</strong>
          {deduplicated && " · Duplicate blocked. Showing your first booking."}
          {" · Order ID: "}
          <span className="font-mono text-xs">{booking.vendor_order_id || "n/a"}</span>
          {" · "}
          <Link href="/ledger" className="underline">
            View in Ledger
          </Link>
        </div>
      )}

      {booking && (booking.status === "unknown" || booking.status === "pending") && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          <strong>Checking — don&apos;t book again.</strong>{" "}
          {booking.needs_human
            ? "Check Swiggy app or call 080-67466729."
            : booking.vendor_order_id
              ? `Order ID: ${booking.vendor_order_id}.`
              : ""}{" "}
          <Link href="/ledger" className="underline">
            View in Ledger
          </Link>
        </div>
      )}

      {booking && booking.status === "failed" && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <strong>Failed</strong> &middot;{" "}
          {booking.failure_reason || "The provider rejected the request."}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <section className="mb-8 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-base font-bold text-zinc-950">Find a Restaurant</h2>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void search(q);
          }}
        >
          <label className="flex flex-col gap-1 text-xs font-semibold text-zinc-600">
            Area or venue
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950"
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-zinc-600">
            Date
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950"
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-zinc-600">
            Guests
            <input
              type="number"
              min={1}
              max={12}
              value={guests}
              onChange={(e) => setGuests(Number(e.target.value))}
              className="w-24 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950"
              required
            />
          </label>
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-bold text-white shadow-xs transition hover:bg-blue-700"
          >
            Search
          </button>
        </form>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-extrabold text-zinc-950">Restaurants</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((r) => (
            <article
              key={r.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div>
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-zinc-950 to-blue-600 text-sm font-extrabold text-white">
                    {r.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-bold text-zinc-950">{r.name}</h3>
                    <div className="text-xs text-zinc-500">
                      {r.area} &middot; {r.cuisine}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 tabular-nums">
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-700">
                    {r.rating}&#9733;
                  </span>
                  {r.cost_for_two && (
                    <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-700">
                      &#8377;{r.cost_for_two} for two
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void loadSlots(r)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-bold text-zinc-900 transition hover:bg-zinc-50"
              >
                View slots &rarr;
              </button>
            </article>
          ))}
        </div>
      </section>

      {selected && (
        <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-extrabold text-zinc-950">
            Slots for {selected.name}
          </h2>
          <p className="mt-0.5 text-sm text-zinc-500 tabular-nums">
            {date} &middot; {guests} guests
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {slots.map((slot) =>
              slot.deal_id ? (
                <button
                  key={`${slot.time}-${slot.deal_id}`}
                  type="button"
                  disabled
                  className="cursor-not-allowed rounded-lg border border-zinc-200 bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-500"
                >
                  {slot.time} &middot; {slot.label} — Paid UPI (Phase 4)
                </button>
              ) : (
                <button
                  key={slot.time}
                  type="button"
                  disabled={busy}
                  onClick={() => void bookSlot(slot)}
                  className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
                >
                  Book {slot.time} (Free)
                </button>
              )
            )}
          </div>
        </section>
      )}
    </div>
  );
}
