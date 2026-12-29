import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import { getNewsWireItems } from "@/lib/queries";
import { OpenNewsWireBand } from "@/components/macro-wire-widgets";
import { NewsletterSection } from "@/components/newsletter";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "India & World Wire",
  description: "Indian and international business headlines and central bank releases.",
  alternates: { canonical: "/wire" },
};

export default async function WirePage() {
  const items = await getNewsWireItems(40);

  return (
    <main className="container" id="main-content">
      <div className="page-heading">
        <div className="breadcrumb">
          <Link href="/">Home</Link>
          <ChevronRight size={11} />
          <span>Open Wire</span>
        </div>
        <span className="eyebrow">LIVE PUBLIC RSS FEEDS</span>
        <h1>India & World Wire</h1>
        <p>
          Follow Indian markets, world news and central bank decisions. Select a publisher to browse its latest headlines.
        </p>
      </div>

      <OpenNewsWireBand items={items} showAll />
      <div style={{ height: 35 }} />
      <NewsletterSection />
    </main>
  );
}
