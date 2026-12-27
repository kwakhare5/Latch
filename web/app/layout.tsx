import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { AdapterModeProvider } from "@/components/AdapterModeProvider";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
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
        <AdapterModeProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </AdapterModeProvider>
      </body>
    </html>
  );
}
