"use client";

import { useEffect, useState } from "react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { StatusBadge } from "@/components/StatusBadge";
import {
  api,
  type BookResponse,
  type LedgerAction,
  type Restaurant,
  type Slot,
} from "@/lib/api";
import { formatActionLabel, formatTimestamp } from "@/lib/format";

function getRestaurantId(r: Restaurant, idx: number): string {
  return String(r.restaurant_id ?? r.id ?? `rest-${idx}`);
}

function getRestaurantName(r: Restaurant, idx: number): string {
  return String(r.name ?? `Venue ${idx + 1}`);
}

function getSlotTime(s: Slot): string {
  return String(s.slot_time ?? s.time ?? s.label ?? "20:00");
}

function getSlotAmountInr(s: Slot): number {
  return Number(s.amount_inr ?? s.fee_inr ?? 0);
}

function isPaidSlot(s: Slot): boolean {
  return Boolean(s.deal_id && s.deal_id.trim()) || getSlotAmountInr(s) > 0;
}

export default function BookPage() {
  const [query, setQuery] = useState("Indiranagar");
  const [date, setDate] = useState("");
  const [guests, setGuests] = useState(2);

  useEffect(() => {
    setDate(new Date().toISOString().slice(0, 10));
  }, []);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRest, setSelectedRest] = useState<Restaurant | null>(null);
  const [selectedRestId, setSelectedRestId] = useState<string>("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BookResponse | null>(null);
  const [recentBookings, setRecentBookings] = useState<LedgerAction[]>([]);

  useEffect(() => {
    api
      .ledger()
      .then((d) => setRecentBookings(d.actions.slice(0, 6)))
      .catch(() => {
        // Keep booking page usable even if recent list cannot load yet.
      });
  }, [result]);

  async function handleSearch(e?: React.FormEvent) {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    setSelectedRest(null);
    setSlots([]);
    setSelectedSlot("");
    try {
      const data = await api.restaurants(query.trim() || "Indiranagar");
      if (!data.is_authenticated) {
        setError("Log in with Swiggy first to search live venues.");
        setRestaurants([]);
        return;
      }
      setRestaurants(data.restaurants);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load venues.");
    } finally {
      setLoading(false);
    }
  }

  async function handlePickRestaurant(r: Restaurant, idx: number) {
    const id = getRestaurantId(r, idx);
    setSelectedRest(r);
    setSelectedRestId(id);
    setSelectedSlot("");
    setResult(null);
    setError(null);
    try {
      const data = await api.slots(id, date, guests);
      setSlots(data.slots);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load slots.");
    }
  }

  async function handleConfirm() {
    if (!selectedRestId || !selectedSlot) return;
    setBooking(true);
    setError(null);
    setResult(null);
    try {
      const res = await api.book({
        restaurant_id: selectedRestId,
        date,
        slot_time: selectedSlot,
        guests,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed.");
    } finally {
      setBooking(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <Navbar />

      <main className="container-content section-space">
        <div className="max-w-[640px]">
          <h1 className="text-heading">Book a table.</h1>
          <p className="text-deck mt-3">
            Free tables only. Protected from double booking.
          </p>
        </div>

        {/* Search Bar */}
        <form
          onSubmit={handleSearch}
          className="mt-10 grid grid-cols-1 gap-3 rounded-2xl border border-border-base bg-surface-card p-4 sm:grid-cols-[1fr_160px_110px_auto] sm:items-end"
        >
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-medium text-ink-muted">
              Search restaurants
            </span>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Indiranagar"
              className="h-11 w-full rounded-[10px] border border-border-base bg-[#faf9f7] px-3.5 text-[14px] text-ink-strong outline-none focus:border-brand"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-medium text-ink-muted">
              Date
            </span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-11 w-full rounded-[10px] border border-border-base bg-[#faf9f7] px-3 text-[14px] text-ink-strong outline-none focus:border-brand"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-medium text-ink-muted">
              Guests
            </span>
            <input
              type="number"
              min={1}
              max={12}
              value={guests}
              onChange={(e) => setGuests(Number(e.target.value))}
              className="h-11 w-full rounded-[10px] border border-border-base bg-[#faf9f7] px-3 text-[14px] text-ink-strong tabular-nums outline-none focus:border-brand"
            />
          </label>
          <button type="submit" disabled={loading} className="btn-primary h-11">
            {loading ? "Searching..." : "Search restaurants"}
          </button>
        </form>

        {error && (
          <div className="mt-6 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[14px] text-status-error">
            {error}
          </div>
        )}

        {/* Booking Outcome */}
        {result && (
          <div className="mt-6 rounded-2xl border border-border-base bg-surface-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                {result.deduplicated && (
                  <div className="text-[13px] font-medium text-status-warning">
                    Duplicate blocked. Showing your first booking.
                  </div>
                )}
                <div className="text-[16px] font-semibold text-ink-strong">
                  {formatActionLabel(result.action)}
                </div>
                <div className="font-mono text-[12px] text-ink-muted">
                  Ref: {result.action.idempotency_key}
                </div>
              </div>
              <StatusBadge
                status={result.action.status}
                needsHuman={result.action.needs_human}
                paymentState={result.action.payment_state}
              />
            </div>
          </div>
        )}

        {/* Venues Grid */}
        {restaurants.length > 0 && (
          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {restaurants.map((r, idx) => {
              const id = getRestaurantId(r, idx);
              const active = id === selectedRestId;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handlePickRestaurant(r, idx)}
                  className={`rounded-2xl border p-5 text-left transition-colors ${
                    active
                      ? "border-brand bg-surface-muted"
                      : "border-border-base bg-surface-card hover:bg-surface-muted"
                  }`}
                >
                  <div className="text-[16px] font-semibold text-ink-strong">
                    {getRestaurantName(r, idx)}
                  </div>
                  <div className="mt-1 text-[13px] text-ink-muted">
                    {String(r.locality ?? r.area ?? r.cuisine ?? "Restaurant")}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Slot Picker */}
        {selectedRest && (
          <div className="mt-10 rounded-2xl border border-border-base bg-surface-card p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-[18px] font-semibold text-ink-strong">
                  Pick a slot
                </h2>
                <p className="mt-1 text-[14px] text-ink-muted">
                  {String(selectedRest.name ?? selectedRestId)} · {date} ·{" "}
                  {guests} guests
                </p>
              </div>
              <span className="rounded-full bg-surface-hover px-3 py-1 text-[12px] font-medium text-ink-muted">
                Paid slots coming soon
              </span>
            </div>

            {slots.length === 0 ? (
              <p className="mt-6 text-[14px] text-ink-muted">
                No free times on this date.
              </p>
            ) : (
              <div className="mt-6 flex flex-wrap gap-2.5">
                {slots.map((s, idx) => {
                  const time = getSlotTime(s);
                  const paid = isPaidSlot(s);
                  const amountInr = getSlotAmountInr(s);
                  const active = !paid && time === selectedSlot;
                  return (
                    <button
                      key={`${time}-${idx}`}
                      type="button"
                      disabled={paid}
                      title={paid ? "Paid slots are coming soon" : undefined}
                      onClick={() => {
                        if (!paid) setSelectedSlot(time);
                      }}
                      className={`rounded-full px-4 py-2 text-[14px] font-medium transition-colors ${
                        paid
                          ? "cursor-not-allowed border border-border-subtle bg-surface-muted text-ink-subtle opacity-70"
                          : active
                          ? "bg-ink-strong text-surface-card"
                          : "border border-border-base bg-[#faf9f7] text-ink-strong hover:bg-surface-muted"
                      }`}
                    >
                      {paid
                        ? `${time} · ${amountInr > 0 ? `₹${amountInr}` : "Paid"} (coming soon)`
                        : time}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!selectedSlot || booking}
                onClick={handleConfirm}
                className="btn-primary disabled:opacity-40"
              >
                {booking ? "Booking..." : "Book free table"}
              </button>
              <button
                type="button"
                disabled
                className="btn-secondary cursor-not-allowed opacity-50"
              >
                Paid slots coming soon
              </button>
            </div>
          </div>
        )}

        {recentBookings.length > 0 && (
          <section className="mt-14 border-t border-border-subtle pt-10">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink-strong">
              Recent bookings
            </h2>
            <div className="mt-5 overflow-hidden rounded-2xl border border-border-base bg-surface-card">
              {recentBookings.map((a, idx) => (
                <div
                  key={a.id}
                  className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 ${
                    idx !== 0 ? "border-t border-border-subtle" : ""
                  }`}
                >
                  <div>
                    <div className="text-[14px] font-medium text-ink-strong">
                      {formatActionLabel(a)}
                    </div>
                    <div className="mt-0.5 text-[12px] text-ink-subtle">
                      {formatTimestamp(a.created_at)}
                    </div>
                  </div>
                  <StatusBadge
                    status={a.status}
                    needsHuman={a.needs_human}
                    paymentState={a.payment_state}
                  />
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
