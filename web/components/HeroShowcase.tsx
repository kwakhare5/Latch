"use client";

import { useState } from "react";
import { LatchLogoMark } from "./Icons";

type ScenarioId = "free" | "upi" | "timeout";

const SCENARIOS: {
  id: ScenarioId;
  label: string;
  caption: string;
}[] = [
  {
    id: "free",
    label: "Free table",
    caption:
      "A free table on your laptop. Tap once, lock the slot, and a second tap never books twice.",
  },
  {
    id: "upi",
    label: "UPI prebook",
    caption:
      "A paid deal on your phone. Your seat stays held while you pay, and confirms only once payment clears.",
  },
  {
    id: "timeout",
    label: "On timeout",
    caption:
      "Connection dropped mid-booking. Latch checks the real status instead of retrying blindly.",
  },
];

export function HeroShowcase() {
  const [active, setActive] = useState<ScenarioId>("free");
  const current = SCENARIOS.find((s) => s.id === active) ?? SCENARIOS[0];

  return (
    <div className="mt-12 w-full">
      {/* Segmented Pill Tablist */}
      <div className="flex justify-center">
        <div
          role="tablist"
          aria-label="Booking scenarios"
          className="inline-flex items-center gap-1 rounded-full bg-surface-muted p-1"
        >
          {SCENARIOS.map((s) => {
            const selected = s.id === active;
            return (
              <button
                key={s.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setActive(s.id)}
                className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
                  selected
                    ? "bg-ink-strong text-white"
                    : "text-ink-muted hover:text-ink-strong"
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Large Light Showcase Card with Orange Radial Polka-Dot Grid */}
      <div className="relative mx-auto mt-6 overflow-hidden rounded-[28px] border border-border-base bg-surface-muted px-5 pt-8 pb-7 sm:px-10 sm:pt-12 sm:pb-9">
        <div
          aria-hidden="true"
          className="dot-grid-backdrop pointer-events-none absolute inset-0"
        />

        <div className="relative z-10 mx-auto max-w-[760px]">
          {active === "free" && (
            <div className="overflow-hidden rounded-[18px] border border-border-base bg-white shadow-[0_18px_50px_rgba(20,20,19,0.08)]">
              <div className="flex items-center justify-between border-b border-border-base bg-[#faf9f7] px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#e2e0dc]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#e2e0dc]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#e2e0dc]" />
                </div>
                <div className="rounded-md bg-surface-muted px-10 py-1 font-mono text-[11px] text-ink-muted">
                  latchh.vercel.app
                </div>
                <div className="w-10" />
              </div>

              <div className="p-6 sm:p-10">
                <div className="mb-7 flex items-center justify-center">
                  <LatchLogoMark className="h-6 w-6" />
                </div>

                <div className="space-y-6 text-left">
                  <div className="border-l-[3px] border-brand pl-5">
                    <p className="text-[16px] leading-relaxed text-ink-strong sm:text-[18px]">
                      Truffles Indiranagar &middot; Friday, 8:00 PM &middot; 4
                      guests. Your slot is locked and confirmed once with
                      Swiggy Dineout.
                    </p>
                  </div>

                  <div className="border-l-[3px] border-ink-strong pl-5">
                    <p className="text-[15px] leading-relaxed text-ink-strong">
                      Second tap ignored. Only one table was booked.
                    </p>
                  </div>

                  <p className="pl-6 text-[14px] text-ink-muted">
                    Receipt saved automatically so you never have to check
                    twice.
                  </p>
                </div>
              </div>
            </div>
          )}

          {active === "upi" && (
            <div className="mx-auto max-w-[340px] overflow-hidden rounded-[36px] border border-border-base bg-white p-5 text-left shadow-[0_18px_50px_rgba(20,20,19,0.08)]">
              <div className="flex items-center justify-between text-[12px] text-ink-muted">
                <span className="font-medium text-ink-strong">8:14</span>
                <div className="h-4 w-20 rounded-full bg-surface-muted" />
                <span>5G</span>
              </div>

              <div className="mt-7 space-y-5">
                <div className="border-l-[3px] border-brand pl-4">
                  <p className="text-[15px] leading-relaxed text-ink-strong">
                    Araku Coffee &middot; Saturday, 9:00 PM. ₹200 UPI prebook
                    deal held safely while you complete payment.
                  </p>
                </div>

                <div className="border-l-[3px] border-ink-strong pl-4">
                  <p className="text-[14px] text-ink-muted">
                    Confirm only runs after UPI reports success.
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between rounded-full border border-border-base bg-[#faf9f7] px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-[11px] font-semibold text-white">
                      ₹
                    </span>
                    <div className="flex items-end gap-[3px]">
                      {[8, 14, 10, 16, 9, 13, 7, 11].map((h, i) => (
                        <span
                          key={i}
                          style={{ height: `${h}px` }}
                          className={`w-[3px] rounded-full ${
                            i < 4 ? "bg-brand" : "bg-[#d6d3d1]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-ink-muted">
                    Waiting
                  </span>
                </div>
              </div>
            </div>
          )}

          {active === "timeout" && (
            <div className="grid grid-cols-1 items-center gap-5 text-left sm:grid-cols-[260px_1fr]">
              <div className="rounded-[28px] border border-border-base bg-white p-5 shadow-[0_18px_50px_rgba(20,20,19,0.08)]">
                <div className="text-center">
                  <div className="text-[11px] text-ink-muted">
                    Friday 28 December
                  </div>
                  <div className="mt-0.5 font-serif text-[36px] font-medium leading-none text-ink-strong">
                    21:41
                  </div>
                </div>
                <div className="mt-6 rounded-2xl border border-border-base bg-[#faf9f7] p-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <LatchLogoMark className="h-4 w-4" />
                      <span className="text-[12px] font-medium text-ink-strong">
                        Checking status
                      </span>
                    </div>
                    <span className="h-2 w-2 rounded-full bg-brand" />
                  </div>
                  <p className="mt-2 text-[12px] text-ink-muted">
                    Connection dropped. No retry sent.
                  </p>
                </div>
              </div>

              <div className="rounded-[18px] border border-border-base bg-white p-6 shadow-[0_18px_50px_rgba(20,20,19,0.08)] sm:p-8">
                <div className="text-[12px] font-medium text-ink-muted">
                  Toit Brewpub &middot; 9:00 PM
                </div>
                <div className="mt-5 space-y-5">
                  <div className="border-l-[3px] border-brand pl-4">
                    <p className="text-[15px] text-ink-strong">
                      Status check returned Confirmed.
                    </p>
                  </div>
                  <div className="border-l-[3px] border-ink-strong pl-4">
                    <p className="text-[14px] text-ink-muted">
                      1 booking total. Zero blind retries.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <p className="relative z-10 mx-auto mt-7 max-w-[520px] text-center text-[14px] text-ink-muted">
          {current.caption}
        </p>
      </div>
    </div>
  );
}
