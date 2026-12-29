import Link from "next/link";
import { FaqAccordion } from "@/components/FaqAccordion";
import { Footer } from "@/components/Footer";
import { HeroShowcase } from "@/components/HeroShowcase";
import { Navbar } from "@/components/Navbar";

const COMPARISONS = [
  {
    case: "Double tap",
    without: "Two tables booked",
    withLatch: "One booking, second ignored",
  },
  {
    case: "Connection drop",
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

      <main className="flex flex-col gap-24 pb-24 lg:gap-32 lg:pb-32">
        {/* 1. Hero Section */}
        <section className="container-content pt-12 text-center lg:pt-16">
          <h1 className="text-display mx-auto max-w-[780px]">
            Swiggy Dineout MCP, without double bookings.
          </h1>
          <p className="text-deck mx-auto mt-5 max-w-[560px]">
            Swiggy’s booking tool has no duplicate check and no booking history.
            Latch adds both — and saves every order ID.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link href="/demo" className="btn-primary">
                Try live demo
              </Link>
              <Link href="/book" className="btn-secondary">
                Book a table
              </Link>
            </div>
            <span className="text-[13px] text-ink-subtle">
              Demo runs safely against a local stub. No real money or Swiggy
              login.
            </span>
          </div>

          <HeroShowcase />
        </section>

        {/* 2. Why Latch — Without vs With Comparison */}
        <section className="container-content">
          <div className="mx-auto max-w-[820px]">
            <h2 className="text-heading text-center">
              What breaks without Latch.
            </h2>
            <div className="mt-10 overflow-hidden rounded-[20px] border border-border-base bg-white">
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

        {/* 3. 6-Column Bento Grid (2 + 3 + 1) */}
        <section id="features" className="container-content">
          <h2 className="text-heading text-center">What Latch adds.</h2>

          <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-6">
            {/* Row 1 Left (col-span-3) */}
            <div className="flex flex-col justify-between rounded-[16px] border border-border-base bg-white p-6 md:col-span-3">
              <div className="rounded-[12px] border border-border-subtle bg-[#faf9f7] p-5">
                <div className="text-[12px] font-medium text-ink-subtle">
                  Before calling Swiggy
                </div>
                <ul className="mt-3.5 space-y-2.5 text-[14px] text-ink-strong">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                    <span>Intent locked before the request leaves</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                    <span>Duplicate taps stop at the door</span>
                  </li>
                </ul>
              </div>
              <div className="mt-6">
                <h3 className="font-serif text-[24px] font-medium tracking-[-0.015em] text-ink-strong">
                  One click, one table
                </h3>
                <p className="text-body mt-1.5">
                  Tapping twice on slow Wi-Fi returns the same booking instead
                  of creating a second one.
                </p>
              </div>
            </div>

            {/* Row 1 Right (col-span-3) */}
            <div className="flex flex-col justify-between rounded-[16px] border border-border-base bg-white p-6 md:col-span-3">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between rounded-[12px] border border-border-subtle bg-[#faf9f7] px-4 py-3.5">
                  <div>
                    <div className="text-[11px] font-medium text-brand">
                      Booked
                    </div>
                    <div className="text-[14px] font-medium text-ink-strong">
                      Truffles Indiranagar · 8:00 PM
                    </div>
                  </div>
                  <span className="font-mono text-[12px] text-ink-subtle">
                    ₹0
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-[12px] border border-border-subtle bg-[#faf9f7]/70 px-4 py-3.5">
                  <div>
                    <div className="text-[11px] font-medium text-ink-subtle">
                      Upcoming
                    </div>
                    <div className="text-[14px] font-medium text-ink-muted">
                      Araku Coffee · 9:00 PM
                    </div>
                  </div>
                  <span className="font-mono text-[12px] text-ink-subtle">
                    UPI
                  </span>
                </div>
              </div>
              <div className="mt-6">
                <h3 className="font-serif text-[24px] font-medium tracking-[-0.015em] text-ink-strong">
                  Always know what’s booked
                </h3>
                <p className="text-body mt-1.5">
                  Every reservation stays visible with its real confirmation
                  status and order ID.
                </p>
              </div>
            </div>

            {/* Row 2 Col 1 (col-span-2) */}
            <div className="flex flex-col justify-between rounded-[16px] border border-border-base bg-white p-6 md:col-span-2">
              <div className="rounded-[12px] border border-border-subtle bg-[#faf9f7] p-4">
                <div className="text-[11px] text-ink-subtle">Free table</div>
                <div className="mt-3 space-y-2 border-l-2 border-brand pl-3 text-[13px] text-ink-strong">
                  <div>1. Lock slot</div>
                  <div>2. Confirm once</div>
                </div>
              </div>
              <div className="mt-6">
                <h3 className="font-serif text-[22px] font-medium tracking-[-0.015em] text-ink-strong">
                  Free tables
                </h3>
                <p className="text-body mt-1.5">
                  Reserve ₹0 tables in one call with zero extra steps.
                </p>
              </div>
            </div>

            {/* Row 2 Col 2 (col-span-2) */}
            <div className="flex flex-col justify-between rounded-[16px] border border-border-base bg-white p-6 md:col-span-2">
              <div className="rounded-[12px] border border-border-subtle bg-[#faf9f7] p-4">
                <div className="text-[13px] text-ink-muted">
                  Held until payment clears.
                </div>
                <div className="mt-4 flex items-center justify-between rounded-full border border-border-base bg-white px-3 py-1.5">
                  <div className="flex items-end gap-[2px]">
                    {[6, 11, 8, 12, 7, 9].map((h, i) => (
                      <span
                        key={i}
                        style={{ height: `${h}px` }}
                        className={`w-[2.5px] rounded-full ${
                          i < 3 ? "bg-brand" : "bg-[#d6d3d1]"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="font-mono text-[10px] text-ink-muted">
                    UPI
                  </span>
                </div>
              </div>
              <div className="mt-6">
                <h3 className="font-serif text-[22px] font-medium tracking-[-0.015em] text-ink-strong">
                  UPI prebooks
                </h3>
                <p className="text-body mt-1.5">
                  Order confirmation runs only after payment succeeds.
                </p>
              </div>
            </div>

            {/* Row 2 Col 3 (col-span-2) */}
            <div className="flex flex-col justify-between rounded-[16px] border border-border-base bg-white p-6 md:col-span-2">
              <div className="space-y-2 rounded-[12px] border border-border-subtle bg-[#faf9f7] p-4 text-[13px]">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-ink-strong">
                    <span className="h-2 w-2 rounded-full bg-status-success" />
                    Booked
                  </span>
                  <span className="font-mono text-[11px] text-ink-subtle">
                    Saved
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-ink-strong">
                    <span className="h-2 w-2 rounded-full bg-brand" />
                    Awaiting UPI
                  </span>
                  <span className="font-mono text-[11px] text-ink-subtle">
                    Held
                  </span>
                </div>
              </div>
              <div className="mt-6">
                <h3 className="font-serif text-[22px] font-medium tracking-[-0.015em] text-ink-strong">
                  Status checks, not retries
                </h3>
                <p className="text-body mt-1.5">
                  Check any unsure booking using its order ID without sending a
                  second booking request.
                </p>
              </div>
            </div>

            {/* Row 3 Full Width (col-span-6) */}
            <div className="flex flex-col items-start justify-between gap-8 rounded-[16px] border border-border-base bg-white p-7 md:col-span-6 md:flex-row-reverse md:items-center">
              <div className="flex items-center gap-3">
                {[
                  { label: "Lock", dot: "bg-brand" },
                  { label: "Pay", dot: "bg-[#2563eb]" },
                  { label: "Save", dot: "bg-status-success" },
                ].map((tile) => (
                  <div
                    key={tile.label}
                    className="flex h-20 w-20 flex-col items-center justify-center gap-2 rounded-[16px] border border-border-base bg-[#faf9f7]"
                  >
                    <span className={`h-2.5 w-2.5 rounded-full ${tile.dot}`} />
                    <span className="text-[12px] font-medium text-ink-muted">
                      {tile.label}
                    </span>
                  </div>
                ))}
              </div>
              <div className="max-w-[520px]">
                <h3 className="font-serif text-[26px] font-medium tracking-[-0.015em] text-ink-strong">
                  Built for Swiggy Dineout
                </h3>
                <p className="text-body mt-2">
                  Sits quietly in front of Swiggy’s booking tools so every table
                  is locked first, verified on timeouts, and saved permanently.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. FAQ Accordion */}
        <section id="faq" className="container-reader">
          <h2 className="text-heading mb-8 text-center">Questions</h2>
          <FaqAccordion />
        </section>

        {/* 5. Bottom Conversion CTA */}
        <section className="container-content text-center">
          <h2 className="text-heading">See how it handles a crash.</h2>
          <p className="text-deck mx-auto mt-3 max-w-[460px]">
            Trigger a double-tap, timeout, or mid-flight crash with no Swiggy
            login required.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link href="/demo" className="btn-primary">
              Try live demo
            </Link>
            <Link href="/book" className="btn-secondary">
              Book a table
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
