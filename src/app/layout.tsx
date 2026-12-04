import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Corporate News — Business. Beyond the Headlines.",
    template: "%s | Corporate News",
  },
  description:
    "Independent journalism and informed perspectives on Indian and global business. Corporate news, markets, economy, technology, startups and leadership.",
  keywords: [
    "corporate news",
    "Indian business",
    "markets",
    "economy",
    "technology",
    "startups",
    "business journalism",
  ],
  openGraph: {
    title: "Corporate News — Business. Beyond the Headlines.",
    description: "Your trusted lens on Indian and global business.",
    type: "website",
    siteName: "Corporate News",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://images.pexels.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://images.pexels.com" />
        <link rel="preconnect" href="https://www.arkatechnovation.com" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
