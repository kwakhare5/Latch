"use client";

import { useEffect, useState } from "react";
import { AlertBanner } from "@/components/AlertBanner";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch, type ActionItem } from "@/lib/api";
import { formatTimestamp, toAlertLevel } from "@/lib/format";

export default function LedgerPage() {
  const [actions, setActions] = useState<ActionItem[]>([]);
  const [flash, setFlash] = useState<{ msg: string; level: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);

  async function loadLedger() {
    setError(null);
    try {
      const data = await apiFetch<{ actions: ActionItem[] }>("/api/ledger");
      setActions(data.actions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Backend offline.");
    }
  }

  useEffect(() => {
    void loadLedger();
  }, []);

  async function checkStatus(id: string) {
    setCheckingId(id);
    setFlash(null);
    setError(null);
    try {
      const data = await apiFetch<{ message: string; level: string }>(
        `/api/ledger/${encodeURIComponent(id)}/check`,
        { method: "POST" }
      );
      setFlash({ msg: data.message, level: data.level });
      await loadLedger();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status check failed.");
    } finally {
      setCheckingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold tracking-[-0.04em] text-ink">
            Ledger
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Permanent history. <strong>0</strong> provider calls on load.
          </p>
        </div>
        <span className="rounded-full bg-surface px-4 py-1.5 text-xs font-semibold text-ink-muted tabular-nums">
          {actions.length} Actions
        </span>
      </div>

      {flash && (
        <AlertBanner level={toAlertLevel(flash.level)} role="status" className="font-medium">
          {flash.msg}
        </AlertBanner>
      )}

      {error && <AlertBanner level="failed">{error}</AlertBanner>}

      <div className="overflow-x-auto rounded-2xl border border-border bg-panel shadow-xs">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-surface text-xs font-bold uppercase tracking-wider text-ink-subtle">
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Adapter</th>
              <th className="px-5 py-3">Order / Key</th>
              <th className="px-5 py-3">Checks</th>
              <th className="px-5 py-3">Notes</th>
              <th className="px-5 py-3">Updated</th>
              <th className="px-5 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border tabular-nums">
            {actions.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-ink-subtle">
                  No Actions yet. Book a table or run Fault Lab.
                </td>
              </tr>
            ) : (
              actions.map((a) => (
                <tr key={a.id} className="align-top transition hover:bg-surface">
                  <td className="px-5 py-4">
                    <StatusBadge status={a.status} needsHuman={a.needs_human} />
                  </td>
                  <td className="px-5 py-4">
                    <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-ink-muted">
                      {a.adapter}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-mono text-xs">
                    <div className={a.vendor_order_id ? "text-ink" : "text-ink-inverse"}>
                      {a.vendor_order_id || "no orderId"}
                    </div>
                    <div className="text-ink-subtle">{a.idempotency_key}</div>
                  </td>
                  <td className="px-5 py-4 text-ink-muted">{a.check_count} / 7</td>
                  <td className="px-5 py-4">
                    {a.status === "unknown" && (
                      <div className="font-semibold text-ink">
                        Checking — don&apos;t book again.
                      </div>
                    )}
                    {a.needs_human && (
                      <div className="text-xs text-ink-muted">
                        Check Swiggy app or call <span className="font-mono">080-67466729</span>.
                      </div>
                    )}
                    {a.failure_reason && (
                      <div className="text-xs text-ink-subtle">{a.failure_reason}</div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 font-mono text-xs text-ink-subtle">
                    {formatTimestamp(a.updated_at)}
                  </td>
                  <td className="px-5 py-4">
                    {a.status === "unknown" && a.vendor_order_id && a.check_count < 7 ? (
                      <button
                        type="button"
                        disabled={checkingId === a.id}
                        onClick={() => void checkStatus(a.id)}
                        className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-panel transition hover:bg-accent-hover disabled:opacity-50"
                      >
                        {checkingId === a.id ? "Checking..." : "Check Status"}
                      </button>
                    ) : (
                      <span className="text-xs text-ink-inverse">
                        {a.status === "unknown" && !a.vendor_order_id
                          ? "No order ID"
                          : a.status === "unknown" && a.check_count >= 7
                            ? "Max checks"
                            : "—"}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
