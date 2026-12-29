"use client";

import Link from "next/link";
import { useState } from "react";
import { api, type FaultDemoResponse } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { StatusBadge } from "./StatusBadge";

type DemoId = "double-tap" | "timeout" | "crash";

const DEMOS: {
  id: DemoId;
  label: string;
  title: string;
  body: string;
  button: string;
  steps: string[];
}[] = [
  {
    id: "double-tap",
    label: "Double-tap",
    title: "Double-tap",
    body: "Sends two booking calls at the same time for the same table. Latch lets only one through.",
    button: "Fire double-tap",
    steps: [
      "1. Saved pending",
      "2. Called tool (1×)",
      "3. Second tap blocked",
    ],
  },
  {
    id: "timeout",
    label: "Timeout",
    title: "Timeout",
    body: "Drops the response mid-booking. Marks it as checking instead of retrying blindly.",
    button: "Fire timeout",
    steps: [
      "1. Saved pending",
      "2. Response dropped",
      "3. Marked checking (no retry)",
    ],
  },
  {
    id: "crash",
    label: "Crash recovery",
    title: "Crash recovery",
    body: "Saves the row before calling out, then simulates a restart. Recovers as checking and never re-books.",
    button: "Fire crash",
    steps: [
      "1. Saved pending",
      "2. Process restarted",
      "3. Recovered as checking",
    ],
  },
];

export function HeroShowcase() {
  const [active, setActive] = useState<DemoId>("double-tap");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultById, setResultById] = useState<
    Partial<Record<DemoId, FaultDemoResponse>>
  >({});

  const current = DEMOS.find((d) => d.id === active) ?? DEMOS[0];
  const result = resultById[active] ?? null;

  async function runActive() {
    setRunning(true);
    setError(null);
    try {
      let res: FaultDemoResponse;
      if (active === "double-tap") {
        res = await api.demoDoubleTap();
      } else if (active === "timeout") {
        res = await api.demoTimeout();
      } else {
        res = await api.demoCrash();
      }
      setResultById((prev) => ({ ...prev, [active]: res }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not reach the backend. Try again in a moment."
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div id="demo" className="mt-10 w-full">
      {/* Scenario Tabs */}
      <div className="flex justify-center">
        <div
          role="tablist"
          aria-label="Live demo scenarios"
          className="inline-flex items-center gap-1 rounded-full bg-surface-muted p-1"
        >
          {DEMOS.map((d) => {
            const selected = d.id === active;
            return (
              <button
                key={d.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => {
                  setActive(d.id);
                  setError(null);
                }}
                className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
                  selected
                    ? "bg-ink-strong text-white"
                    : "text-ink-muted hover:text-ink-strong"
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Interactive Card */}
      <div className="mx-auto mt-5 max-w-[760px] rounded-[24px] border border-border-base bg-surface-card p-6 text-left shadow-[0_14px_40px_rgba(20,20,19,0.05)] sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-[460px]">
            <h2 className="text-[20px] font-semibold tracking-[-0.015em] text-ink-strong">
              {current.title}
            </h2>
            <p className="mt-1.5 text-[14px] leading-relaxed text-ink-muted">
              {current.body}
            </p>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={runActive}
            className="btn-primary shrink-0 disabled:opacity-50"
          >
            {running ? "Running..." : current.button}
          </button>
        </div>

        {/* 3-Step Flow */}
        <div className="mt-6 flex flex-wrap items-center gap-2 text-[13px] font-medium text-ink-strong">
          {current.steps.map((step, i) => (
            <div key={step} className="flex items-center gap-2">
              <span className="rounded-full border border-border-base bg-[#faf9f7] px-3 py-1">
                {step}
              </span>
              {i < current.steps.length - 1 && (
                <span className="text-ink-subtle">→</span>
              )}
            </div>
          ))}
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13px] text-status-error">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-6 border-t border-border-subtle pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[14px] font-medium text-ink-strong">
                {result.result}
              </p>
              <StatusBadge
                status={result.action?.status ?? result.level}
                needsHuman={result.action?.needs_human}
                paymentState={result.action?.payment_state}
              />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-border-subtle bg-[#faf9f7] px-3.5 py-3">
                <div className="text-[11px] text-ink-subtle">
                  Booking calls
                </div>
                <div className="mt-0.5 text-[20px] font-semibold tabular-nums text-ink-strong">
                  {result.calls_made ?? "—"}
                </div>
              </div>
              <div className="rounded-xl border border-border-subtle bg-[#faf9f7] px-3.5 py-3">
                <div className="text-[11px] text-ink-subtle">
                  Duplicates blocked
                </div>
                <div className="mt-0.5 text-[20px] font-semibold tabular-nums text-ink-strong">
                  {result.deduped_count ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-border-subtle bg-[#faf9f7] px-3.5 py-3">
                <div className="text-[11px] text-ink-subtle">Order ID</div>
                <div className="mt-1 truncate font-mono text-[12px] font-medium text-ink-strong">
                  {result.action?.vendor_order_id ?? "None yet"}
                </div>
              </div>
            </div>

            {result.action && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-muted">
                <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono">
                  <span>key: {result.action.idempotency_key}</span>
                  <span>{formatTimestamp(result.action.created_at)}</span>
                </div>
                <Link
                  href="/ledger"
                  className="font-medium text-ink-strong underline-offset-4 hover:underline"
                >
                  View in Bookings →
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      <p className="mt-4 text-center text-[12px] text-ink-subtle">
        Runs against the local stub and Postgres. No real money or Swiggy login.
      </p>
    </div>
  );
}
