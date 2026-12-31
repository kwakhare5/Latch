import Link from "next/link";
import { FaqAccordion } from "@/components/FaqAccordion";
import { Footer } from "@/components/Footer";
import { HeroShowcase } from "@/components/HeroShowcase";
import { Navbar } from "@/components/Navbar";

const COMPARISONS = [
  {
    case: "Double-tap",
    without: "Two tables booked",
    withLatch: "One booking, second ignored",
  },
  {
    case: "Timeout",
    without: "Blind retry, duplicate risk",
    withLatch: "Checks real status quietly",
  },
  {
    case: "Paid UPI deal",
    without: "Confirms or loses track",
    withLatch: "Waits until payment clears",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-bg text-ink">
      <Navbar />

      <main className="flex flex-col gap-20 pb-20 lg:gap-24 lg:pb-24">
        {/* 1. Hero + Live Demo */}
        <section className="container-content pt-10 text-center lg:pt-14">
          <p className="mb-4 text-[13px] font-medium text-ink-muted">
            Built on Swiggy Dineout MCP &middot; Running in sandbox mode pending
            Swiggy production access
          </p>
          <h1 className="text-display mx-auto max-w-[680px]">
            Safe bookings for Swiggy MCP.
          </h1>
          <p className="text-deck mx-auto mt-4 max-w-[520px]">
            Swiggy Dineout MCP has no duplicate check or booking history. Latch
            adds both.
          </p>

          <HeroShowcase />
        </section>

        {/* 2. Without vs With Comparison */}
        <section className="container-content">
          <div className="mx-auto max-w-[760px]">
            <h2 className="text-heading text-center">
              What breaks without Latch.
            </h2>
            <div className="mt-8 overflow-hidden rounded-[20px] border border-border-base bg-white">
              <div className="grid grid-cols-[1.1fr_1fr_1.1fr] border-b border-border-base bg-surface-muted px-5 py-3.5 text-[12px] font-medium text-ink-muted">
                <span>Moment</span>
                <span>Without Latch</span>
                <span className="text-ink-strong">With Latch</span>
              </div>
              {COMPARISONS.map((row, idx) => (
                <div
                  key={row.case}
                  className={`grid grid-cols-[1.1fr_1fr_1.1fr] items-center gap-3 px-5 py-4 text-[14px] ${
                    idx !== 0 ? "border-t border-border-subtle" : ""
                  }`}
                >
                  <span className="font-medium text-ink-strong">
                    {row.case}
                  </span>
                  <span className="text-ink-muted">{row.without}</span>
                  <span className="font-medium text-status-success">
                    {row.withLatch}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. FAQ Accordion */}
        <section id="faq" className="container-reader">
          <h2 className="text-heading mb-8 text-center">Questions</h2>
          <FaqAccordion />
        </section>

        {/* 4. Simple Bottom CTA */}
        <section className="container-content text-center">
          <h2 className="text-heading">Try the booking flow.</h2>
          <p className="text-deck mx-auto mt-3 max-w-[460px]">
            Explore search, safe retries, and saved bookings. Live Swiggy
            bookings turn on once partner access is approved.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link href="/book" className="btn-primary">
              Book a table
            </Link>
            <Link href="/ledger" className="btn-secondary">
              View bookings
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
