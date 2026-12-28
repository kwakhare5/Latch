import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { CheckCircleIcon, LatchLogoMark } from "@/components/Icons";

const PROBLEMS = [
  {
    title: "Double taps.",
    body: "One retry shouldn’t book two tables.",
  },
  {
    title: "Dropped replies.",
    body: "When a request times out, we check first instead of trying again.",
  },
  {
    title: "Lost bookings.",
    body: "Every booking is saved so you always have the receipt.",
  },
];

const PIPELINE = [
  {
    step: "01",
    name: "Save first",
    desc: "Writes down your booking before calling Swiggy.",
    badge: "bg-[#fff2e2] text-[#a65300]",
  },
  {
    step: "02",
    name: "Book once",
    desc: "Blocks duplicate taps and double charges for the same slot.",
    badge: "bg-[#e8f5eb] text-[#14832b]",
  },
  {
    step: "03",
    name: "Check if unsure",
    desc: "Follows up on timeouts and pending payments automatically.",
    badge: "bg-surface-neutral text-ink-muted",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-bg text-ink">
      <Navbar />

      <main>
        {/* Hero */}
        <section className="container-wide pb-16 pt-12 sm:pt-16 lg:pb-20 lg:pt-18">
          <div className="mx-auto max-w-[700px] text-center">
            <h1 className="text-display">Book once. Never twice.</h1>
            <p className="text-deck mx-auto mt-4 max-w-[500px]">
              Safe Swiggy Dineout bookings that stop double bookings and keep
              every receipt.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link href="/book" className="btn-primary">
                Book a table
              </Link>
              <a href="#how-it-works" className="btn-secondary">
                See how it works
              </a>
            </div>
          </div>

          {/* Before / After Comparison Card (100% self-contained) */}
          <div
            className="mx-auto mt-14 max-w-[1000px] rounded-2xl border border-border-base bg-surface-muted p-6 sm:p-8"
            style={{ boxShadow: "var(--shadow-card-md)" }}
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="rounded-xl border border-border-base bg-white p-6">
                <div className="flex items-center justify-between border-b border-border-subtle pb-4">
                  <span className="text-[14px] font-semibold text-ink-strong">
                    Without Latch
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fef2f2] px-2.5 py-0.5 text-[12px] font-medium text-[#b91c1c]">
                    2 bookings
                  </span>
                </div>
                <ol className="mt-5 space-y-3 text-[14px] text-ink-muted">
                  <li className="flex items-center justify-between rounded-lg bg-surface-muted px-3.5 py-2.5">
                    <span>Click Book (network drops)</span>
                    <span className="font-mono text-[12px] text-ink-subtle">timeout</span>
                  </li>
                  <li className="flex items-center justify-between rounded-lg bg-surface-muted px-3.5 py-2.5">
                    <span>Retry same table</span>
                    <span className="font-mono text-[12px] text-[#b91c1c]">booked #2</span>
                  </li>
                  <li className="flex items-center justify-between rounded-lg bg-[#fef2f2] px-3.5 py-2.5 text-[#b91c1c]">
                    <span>Result</span>
                    <span className="font-semibold">Booked twice</span>
                  </li>
                </ol>
              </div>

              <div className="rounded-xl border border-border-base bg-white p-6">
                <div className="flex items-center justify-between border-b border-border-subtle pb-4">
                  <div className="flex items-center gap-2">
                    <LatchLogoMark className="h-5 w-5" />
                    <span className="text-[14px] font-semibold text-ink-strong">
                      With Latch
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-status-success-soft px-2.5 py-0.5 text-[12px] font-medium text-status-success">
                    1 booking
                  </span>
                </div>
                <ol className="mt-5 space-y-3 text-[14px] text-ink-muted">
                  <li className="flex items-center justify-between rounded-lg bg-surface-muted px-3.5 py-2.5">
                    <span>Save request &amp; lock slot</span>
                    <span className="font-mono text-[12px] text-ink-subtle">saved</span>
                  </li>
                  <li className="flex items-center justify-between rounded-lg bg-surface-muted px-3.5 py-2.5">
                    <span>Retry same table</span>
                    <span className="font-mono text-[12px] text-status-success">blocked</span>
                  </li>
                  <li className="flex items-center justify-between rounded-lg bg-status-success-soft px-3.5 py-2.5 text-status-success">
                    <span>Result</span>
                    <span className="font-semibold">Booked once</span>
                  </li>
                </ol>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white px-4 py-3 text-[13px] text-ink-muted border border-border-subtle">
              <div className="flex items-center gap-2">
                <CheckCircleIcon className="h-[18px] w-[18px] shrink-0" />
                <span>Works for free tables and paid UPI deals.</span>
              </div>
              <Link
                href="/ledger"
                className="font-medium text-ink-strong hover:underline underline-offset-4"
              >
                View bookings &rarr;
              </Link>
            </div>
          </div>
        </section>

        {/* 3-Column Problem Row */}
        <section className="container-content section-space border-t border-border-subtle">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10">
            {PROBLEMS.map((p) => (
              <div key={p.title}>
                <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink-strong">
                  {p.title}
                </h2>
                <p className="text-body mt-2">{p.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="container-content section-space border-t border-border-subtle"
        >
          <h2 className="text-heading max-w-[760px]">
            Save first. Book once. Check if unsure.
          </h2>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {PIPELINE.map((item) => (
              <div
                key={item.name}
                className="flex flex-col justify-between rounded-xl border border-border-base bg-surface-muted p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[12px] text-ink-subtle">
                    {item.step}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${item.badge}`}
                  >
                    Always on
                  </span>
                </div>
                <div className="mt-5">
                  <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-ink-strong">
                    {item.name}
                  </h3>
                  <p className="text-body mt-1.5">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Endcap */}
        <section className="container-content flex flex-col items-center justify-center border-t border-border-subtle py-20 text-center">
          <h2 className="text-heading max-w-[600px]">
            One click, one table.
          </h2>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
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
