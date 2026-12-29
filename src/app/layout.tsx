import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.corporateworldnews.net"),
  title: {
    default: "Corporate World News | Latest Business & Market Updates",
    template: "%s | Corporate News",
  },
  description:
    "Get the latest Corporate World News, business headlines, stock market updates, economy, startups, industry insights and global corporate news.",
  keywords: [
    "Corporate World News",
    "Corporate News company",
    "corporate media production",
    "Corporate News India",
    "Latest Business News",
    "Stock Market News",
    "Global Corporate News",
    "Indian Business News",
    "corporate news",
  ],
  openGraph: {
    title: "Corporate World News | Latest Business & Market Updates",
    description:
      "Get the latest Corporate World News, business headlines, stock market updates, economy, startups, industry insights and global corporate news.",
    siteName: "Corporate World News",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: "/logo/Corporate_World_News_logo.png",
        width: 2085,
        height: 796,
        alt: "Corporate World News",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Corporate World News | Latest Business & Market Updates",
    description:
      "Get the latest Corporate World News, business headlines, stock market updates, economy, startups, industry insights and global corporate news.",
    images: ["/logo/Corporate_World_News_logo.png"],
  },
  icons: {
    icon: [{ url: "/logo/favicon.jpeg", type: "image/jpeg" }],
    shortcut: [{ url: "/logo/favicon.jpeg", type: "image/jpeg" }],
    apple: [{ url: "/logo/favicon.jpeg", type: "image/jpeg" }],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://images.pexels.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://images.pexels.com" />
      </head>
      <body>{children}</body>
    </html>
  );
}
