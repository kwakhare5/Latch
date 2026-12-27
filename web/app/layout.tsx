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
    "Exactly-once Guard, permanent Ledger, and automatic Settler for Swiggy Dineout MCP.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={manrope.variable}>
      <body className="flex min-h-screen flex-col bg-white font-sans text-[#0d0d0d] antialiased">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-[#ebebeb] bg-white">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-5 py-8 text-[13px] text-[#737373] sm:px-8">
            <span className="font-semibold text-[#0d0d0d]">Latch</span>
            <span>Exactly-once guard for Swiggy Dineout MCP &middot; Stub Mode</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
