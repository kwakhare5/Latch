"use client";

import { useState } from "react";

const ITEMS = [
  {
    q: "What happens if I double-tap Book?",
    a: "Latch locks your table intent before sending the request. The second tap returns the same booking without calling Swiggy again.",
  },
  {
    q: "What if the connection drops or times out?",
    a: "Latch never retries blindly. It marks the attempt as checking and follows up using read-only status checks until the real outcome is known.",
  },
  {
    q: "How do paid UPI deals work?",
    a: "Your cart is created once and held at Awaiting payment. Order confirmation runs only after UPI payment reports success.",
  },
  {
    q: "Can I cancel a booking through Latch?",
    a: "No. Swiggy Dineout does not expose a cancel or reschedule tool over MCP. Cancel in the Swiggy app or call 080-67466729.",
  },
  {
    q: "Where are my receipts stored?",
    a: "Every booking attempt and confirmation ID stays saved permanently so you can check your status anytime.",
  },
];

export function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-2 rounded-[20px] bg-surface-muted p-2">
      {ITEMS.map((item, idx) => {
        const open = openIndex === idx;
        return (
          <div
            key={item.q}
            className="rounded-[14px] border border-border-base bg-surface-card"
          >
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenIndex(open ? null : idx)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-medium text-ink-strong transition-colors hover:text-black"
            >
              <span>{item.q}</span>
              <span className="shrink-0 text-[18px] leading-none text-ink-muted">
                {open ? "×" : "+"}
              </span>
            </button>
            {open && (
              <div className="border-t border-border-subtle px-5 pb-4 pt-3 text-[14px] leading-relaxed text-ink-muted">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
