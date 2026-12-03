import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ReaderProvider } from "@/components/reader-provider";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { BackToTop } from "@/components/back-to-top";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Corporate News — Business. Beyond the Headlines.", template: "%s | Corporate News" },
  description: "Independent journalism and informed perspectives on Indian and global business. Corporate news, markets, economy, technology, startups and leadership.",
  keywords: ["corporate news", "Indian business", "markets", "economy", "technology", "startups", "business journalism"],
  openGraph: { title: "Corporate News — Business. Beyond the Headlines.", description: "Your trusted lens on Indian and global business.", type: "website", siteName: "Corporate News" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><a href="#main-content" className="skip-link">Skip to content</a><ReaderProvider><Header />{children}<Footer /><BackToTop /></ReaderProvider></body></html>;
}
