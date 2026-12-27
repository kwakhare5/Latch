import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { SiteHeader } from "./components/SiteHeader";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Latch — Book once. Never twice.",
  description:
    "Exactly-once Guard, permanent Ledger, and automatic Settler in front of Swiggy Dineout MCP.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={manrope.variable}>
      <body className="flex min-h-screen flex-col font-sans text-zinc-950 antialiased">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-zinc-200 bg-white text-[13px] text-zinc-500">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-6 py-5">
            <span>
              Latch &middot; Exactly-once guard for Swiggy Dineout MCP &middot; Stub Mode
            </span>
            <span>Single gate. Permanent ledger.</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
