"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { StatusBadge } from "@/components/StatusBadge";
import { api, type LedgerAction } from "@/lib/api";
import { formatActionLabel, formatTimestamp } from "@/lib/format";

export default function LedgerPage() {
  const [actions, setActions] = useState<LedgerAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [checkNotice, setCheckNotice] = useState<{
    id: string;
    message: string;
    level: "confirmed" | "failed" | "unknown";
  } | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .ledger()
      .then((data) => setActions(data.actions))
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load bookings from the backend."
        );
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleCheckStatus(action: LedgerAction) {
    setCheckingId(action.id);
    setError(null);
    setCheckNotice(null);
    try {
      const res = await api.checkLedgerAction(action.id);
      if (res.action) {
        setActions((prev) =>
          prev.map((row) => (row.id === res.action!.id ? res.action! : row))
        );
      }
      if (res.message) {
        setCheckNotice({
          id: action.id,
          message: res.message,
          level: res.level ?? "unknown",
        });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Status check failed."
      );
    } finally {
      setCheckingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <Navbar />

      <main className="container-content section-space">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-[640px]">
            <h1 className="text-heading">Bookings.</h1>
            <p className="text-deck mt-3">
              Every booking attempt saved permanently. Zero Swiggy calls on
              load. Showing sandbox records pending live access.
            </p>
          </div>
          <Link href="/#demo" className="btn-secondary">
            Try live demo
          </Link>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[14px] text-status-error">
            {error}
          </div>
        )}

        {checkNotice && (
          <div className="mt-6 rounded-xl border border-border-base bg-surface-muted px-4 py-3 text-[14px] text-ink-strong">
            {checkNotice.message}
          </div>
        )}

        {loading ? (
          <p className="mt-10 text-[14px] text-ink-muted">
            Loading bookings...
          </p>
        ) : actions.length === 0 && !error ? (
          <div className="mt-10 rounded-2xl border border-border-base bg-surface-card p-8 text-center">
            <h2 className="text-[18px] font-semibold text-ink-strong">
              No bookings yet.
            </h2>
            <p className="mx-auto mt-2 max-w-[400px] text-[14px] text-ink-muted">
              Run a scenario in the live demo or book a real table to see saved
              attempts here.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link href="/#demo" className="btn-primary">
                Try live demo
              </Link>
              <Link href="/book" className="btn-secondary">
                Book a table
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-10 overflow-x-auto rounded-2xl border border-border-base bg-surface-card">
            <table className="w-full min-w-[760px] border-collapse text-left text-[14px]">
              <thead className="border-b border-border-base bg-surface-muted text-[12px] font-medium text-ink-muted">
                <tr>
                  <th className="px-5 py-3.5">Booking</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Source</th>
                  <th className="px-4 py-3.5">Order ID</th>
                  <th className="px-4 py-3.5">Amount</th>
                  <th className="px-4 py-3.5">Time</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {actions.map((action, idx) => {
                  const canCheck =
                    action.status === "unknown" &&
                    Boolean(action.vendor_order_id);
                  const isChecking = checkingId === action.id;
                  return (
                    <tr
                      key={action.id}
                      className={
                        idx !== 0 ? "border-t border-border-subtle" : undefined
                      }
                    >
                      <td className="px-5 py-4 align-top">
                        <div className="font-medium text-ink-strong">
                          {formatActionLabel(action)}
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-ink-subtle">
                          {action.idempotency_key}
                        </div>
                        {action.failure_reason &&
                          action.status !== "failed" && (
                            <div className="mt-1 text-[12px] text-ink-muted">
                              {action.failure_reason}
                            </div>
                          )}
                      </td>
                      <td className="px-4 py-4 align-top">
                        <StatusBadge
                          status={action.status}
                          needsHuman={action.needs_human}
                          paymentState={action.payment_state}
                        />
                      </td>
                      <td className="px-4 py-4 align-top text-[13px] text-ink-muted">
                        {action.adapter === "stub" ? "Demo" : "Swiggy"}
                      </td>
                      <td className="px-4 py-4 align-top font-mono text-[12px] text-ink-muted">
                        {action.vendor_order_id ?? "—"}
                      </td>
                      <td className="px-4 py-4 align-top tabular-nums text-ink-muted">
                        {action.amount_inr && action.amount_inr > 0
                          ? `₹${action.amount_inr}`
                          : "₹0"}
                      </td>
                      <td className="px-4 py-4 align-top text-[12px] text-ink-subtle">
                        {formatTimestamp(action.created_at)}
                      </td>
                      <td className="px-5 py-4 text-right align-top">
                        {canCheck ? (
                          <button
                            type="button"
                            disabled={isChecking}
                            onClick={() => handleCheckStatus(action)}
                            className="btn-sm border border-border-base bg-surface-neutral text-ink-strong hover:bg-surface-active disabled:opacity-50"
                          >
                            {isChecking ? "Checking..." : "Check status"}
                          </button>
                        ) : action.status === "unknown" &&
                          action.needs_human ? (
                          <span className="text-[12px] text-ink-subtle">
                            Check Swiggy app
                          </span>
                        ) : (
                          <span className="text-[12px] text-ink-subtle">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
