import { after } from "next/server";
import { ensureFreshOpenData } from "@/lib/open-data";
import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import { getCategories, getMacroIndicators, getMarketInstruments, getFrontPageStories } from "@/lib/queries";
import { MarketsHubClient } from "@/components/markets-hub-client";
import { MacroScorecard } from "@/components/macro-wire-widgets";
import { CategoryFeed } from "@/components/category-feed";
import { SectionHeading } from "@/components/section-heading";
import { NewsletterSection } from "@/components/newsletter";

export const revalidate = 30;
export const metadata: Metadata = {
  title: "Markets & Data Terminal",
  description: "Live Indian equity indices, top gainers & losers, commodities, currency rates and markets coverage.",
  alternates: { canonical: "/markets" },
};

export default async function MarketsPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  after(ensureFreshOpenData);
  const { topic } = await searchParams;
  const [markets, allArticles, categories, macro] = await Promise.all([
    getMarketInstruments(),
    getFrontPageStories(),
    getCategories(),
    getMacroIndicators(),
  ]);

  const marketCat = categories.find((c) => c.slug === "markets");
  const stories = allArticles.filter((a) => a.category === "markets");
  const topics = marketCat?.topics || ["All", "Stocks", "IPO", "Banking", "Finance", "Mutual Funds", "Commodities"];

  return (
    <main className="container" id="main-content">
      <div className="page-heading">
        <div className="breadcrumb">
          <Link href="/">Home</Link>
          <ChevronRight size={11} />
          <span>Markets</span>
        </div>
        <span className="eyebrow">MARKET INTELLIGENCE</span>
        <h1>Indian & Global Markets</h1>
        <p>
          Benchmark indices, equity movers, commodities, currencies and independent market reporting from the Corporate News desk.
        </p>
      </div>

      <MarketsHubClient
        indices={markets.indices}
        commodities={markets.commodities}
        currencies={markets.currencies}
        gainers={markets.gainers}
        losers={markets.losers}
        active={markets.active}
      />

      <MacroScorecard items={macro} />

      <section style={{ marginBottom: 45 }}>
        <SectionHeading title="Market Reporting & Analysis" />
        <CategoryFeed
          key={`markets-${topic || "All"}`}
          articles={stories}
          topics={topics}
          initialTopic={topic}
        />
      </section>

      <NewsletterSection />
    </main>
  );
}
