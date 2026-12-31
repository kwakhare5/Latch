import type { Metadata } from "next";
import { Inter, Literata } from "next/font/google";
import { SandboxNotice } from "@/components/SandboxNotice";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const literata = Literata({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-literata",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Latch — Safe bookings for Swiggy MCP",
  description:
    "Stops double bookings on Swiggy Dineout and keeps every receipt.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${literata.variable}`}>
      <body className="min-h-screen bg-bg text-ink antialiased">
        <SandboxNotice />
        {children}
      </body>
    </html>
  );
}
