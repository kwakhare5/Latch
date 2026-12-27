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
    <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[36px] font-extrabold tracking-[-0.04em] text-[#0d0d0d] sm:text-[44px]">
            Book a table
          </h1>
          <p className="mt-1 text-[15px] text-[#666666]">
            Signed in as <span className="font-mono text-[13px] text-[#0d0d0d]">{userId}</span>
          </p>
        </div>
        <Link
          href="/ledger"
          className="rounded-full border border-[#e5e5e5] bg-white px-5 py-2.5 text-[14px] font-semibold text-[#0d0d0d] transition hover:bg-[#f5f5f5]"
        >
          View Ledger &rarr;
        </Link>
      </div>

      {booking && booking.status === "confirmed" && (
        <div
          role="status"
          className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-[14px] text-emerald-900"
        >
          <strong>&#10003; Confirmed</strong>
          {deduplicated && " · Duplicate blocked. Showing your first booking."}
          {" · Order ID: "}
          <span className="font-mono text-[12px]">{booking.vendor_order_id || "n/a"}</span>
          {" · "}
          <Link href="/ledger" className="underline">
            View in Ledger
          </Link>
        </div>
      )}

      {booking && (booking.status === "unknown" || booking.status === "pending") && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-[14px] text-amber-900"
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
          className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-[14px] text-red-900"
        >
          <strong>Failed</strong> &middot;{" "}
          {booking.failure_reason || "The provider rejected the request."}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-[14px] text-red-900"
        >
          {error}
        </div>
      )}

      {/* Search Bar */}
      <form
        className="mb-10 flex flex-wrap items-center gap-2.5 rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-3"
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
          className="min-w-[200px] flex-1 rounded-full border border-[#e5e5e5] bg-white px-5 py-2.5 text-[14px] font-medium text-[#0d0d0d] outline-none focus:border-[#0d0d0d]"
          required
        />
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Date"
          className="rounded-full border border-[#e5e5e5] bg-white px-4 py-2.5 text-[14px] font-medium text-[#0d0d0d] outline-none focus:border-[#0d0d0d]"
          required
        />
        <input
          type="number"
          min={1}
          max={12}
          value={guests}
          onChange={(e) => setGuests(Number(e.target.value))}
          aria-label="Guests"
          className="w-24 rounded-full border border-[#e5e5e5] bg-white px-4 py-2.5 text-[14px] font-medium text-[#0d0d0d] outline-none focus:border-[#0d0d0d]"
          required
        />
        <button
          type="submit"
          className="rounded-full bg-[#0d0d0d] px-6 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#262626]"
        >
          Search
        </button>
      </form>

      {/* Gallery Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {restaurants.map((r) => (
          <article
            key={r.id}
            className="flex flex-col justify-between gap-6 rounded-3xl border border-[#ebebeb] bg-[#f7f7f7] p-6 transition hover:bg-[#f2f2f2]"
          >
            <div>
              <div className="flex items-center gap-3.5">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#0d0d0d] text-[15px] font-extrabold text-white">
                  {r.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#0d0d0d]">
                    {r.name}
                  </h2>
                  <p className="text-[13px] text-[#666666]">
                    {r.area} &middot; {r.cuisine}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 tabular-nums">
                <span className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-[#0d0d0d] shadow-xs">
                  {r.rating}&#9733;
                </span>
                {r.cost_for_two && (
                  <span className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-[#525252] shadow-xs">
                    &#8377;{r.cost_for_two} for two
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadSlots(r)}
              className="w-full rounded-full bg-white px-5 py-2.5 text-[14px] font-semibold text-[#0d0d0d] shadow-xs transition hover:bg-[#0d0d0d] hover:text-white"
            >
              View slots
            </button>
          </article>
        ))}
      </div>

      {selected && (
        <section className="mt-8 rounded-3xl border border-[#ebebeb] bg-white p-7 shadow-[0_8px_28px_-14px_rgba(0,0,0,0.08)]">
          <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-[#0d0d0d]">
            Slots for {selected.name}
          </h2>
          <p className="mt-1 text-[14px] text-[#666666] tabular-nums">
            {date} &middot; {guests} guests
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            {slots.map((slot) =>
              slot.deal_id ? (
                <button
                  key={`${slot.time}-${slot.deal_id}`}
                  type="button"
                  disabled
                  className="cursor-not-allowed rounded-full border border-[#ebebeb] bg-[#f5f5f5] px-5 py-2.5 text-[14px] font-semibold text-[#8c8c8c]"
                >
                  {slot.time} &middot; {slot.label} — Paid UPI (Phase 4)
                </button>
              ) : (
                <button
                  key={slot.time}
                  type="button"
                  disabled={busy}
                  onClick={() => void bookSlot(slot)}
                  className="rounded-full bg-[#0d0d0d] px-5 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#262626] disabled:opacity-50"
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
