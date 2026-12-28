"use client";

import { useCallback, useEffect, useState } from "react";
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
  const [notice, setNotice] = useState<string | null>(null);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.ledger();
      setActions(data.actions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  async function handleCheck(actionId: string) {
    setCheckingId(actionId);
    setNotice(null);
    setError(null);
    try {
      const res = await api.checkLedgerAction(actionId);
      setNotice(res.message ?? "Status updated.");
      await loadLedger();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status check failed.");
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
              Saved locally. Opening this page does not call Swiggy.
            </p>
          </div>
          <button
            type="button"
            onClick={loadLedger}
            className="btn-secondary"
          >
            Refresh
          </button>
        </div>

        {notice && (
          <div className="mt-6 rounded-xl border border-[#a7f3d0] bg-status-success-soft px-4 py-3 text-[14px] text-status-success">
            {notice}
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[14px] text-[#b91c1c]">
            {error}
          </div>
        )}

        <div className="mt-10 overflow-x-auto rounded-2xl border border-border-base bg-white">
          <table className="w-full min-w-[720px] border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-muted text-[12px] font-medium text-ink-muted">
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Details</th>
                <th className="px-5 py-3.5">Mode</th>
                <th className="px-5 py-3.5">Checks</th>
                <th className="px-5 py-3.5">Time</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-ink-muted"
                  >
                    Loading history...
                  </td>
                </tr>
              ) : actions.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-ink-muted"
                  >
                    No bookings yet. Book a table or run a test.
                  </td>
                </tr>
              ) : (
                actions.map((a) => (
                  <tr
                    key={a.id}
                    className="border-b border-border-subtle last:border-b-0 hover:bg-surface-muted/60"
                  >
                    <td className="px-5 py-4 align-middle">
                      <StatusBadge
                        status={a.status}
                        needsHuman={a.needs_human}
                        paymentState={a.payment_state}
                      />
                    </td>
                    <td className="px-5 py-4 align-middle">
                      <div className="font-medium text-ink-strong">
                        {formatActionLabel(a)}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-ink-subtle">
                        {a.idempotency_key}
                      </div>
                    </td>
                    <td className="px-5 py-4 align-middle text-[13px] text-ink-muted">
                      {a.adapter === "stub" ? "Demo" : "Live"}
                    </td>
                    <td className="px-5 py-4 align-middle tabular-nums text-ink-muted">
                      {a.check_count}
                    </td>
                    <td className="px-5 py-4 align-middle tabular-nums text-[13px] text-ink-muted">
                      {formatTimestamp(a.created_at)}
                    </td>
                    <td className="px-5 py-4 text-right align-middle">
                      {a.status === "unknown" && !a.needs_human ? (
                        <button
                          type="button"
                          disabled={checkingId === a.id}
                          onClick={() => handleCheck(a.id)}
                          className="btn-sm bg-black text-white hover:bg-[rgba(0,0,0,0.8)] disabled:opacity-40"
                        >
                          {checkingId === a.id ? "Checking..." : "Check status"}
                        </button>
                      ) : (
                        <span className="text-[12px] text-ink-subtle">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>

      <Footer />
    </div>
  );
}
