import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight, ArrowUpRight, ArrowDownRight } from "lucide-react";
import {
  getArticlesByTagSlug,
  getMarketInstruments,
  searchPublishedArticles,
} from "@/lib/queries";
import { CategoryFeed } from "@/components/category-feed";
import { SectionHeading } from "@/components/section-heading";
import { NewsletterSection } from "@/components/newsletter";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { tag } = await getArticlesByTagSlug(slug);
  return {
    title: tag ? `${tag.name}${tag.tickerSymbol ? ` (${tag.tickerSymbol})` : ""} News` : `${slug.toUpperCase()} Coverage`,
    alternates: { canonical: `/company/${slug}` },
  };
}

export default async function CompanyTagPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ tag, articles }, markets] = await Promise.all([
    getArticlesByTagSlug(slug),
    getMarketInstruments(),
  ]);

  const quote = markets.all.find(
    (m) =>
      m.symbol.toLowerCase() === slug.toLowerCase() ||
      m.symbol.toLowerCase() === `${slug.toLowerCase()}_active` ||
      (tag?.tickerSymbol && m.symbol.toLowerCase() === tag.tickerSymbol.toLowerCase())
  );

  const stories =
    articles.length > 0
      ? articles
      : await searchPublishedArticles({ q: tag?.name || slug, limit: 24 });

  const displayName = tag?.name || quote?.name || slug.toUpperCase();

  return (
    <main className="container" id="main-content">
      <div className="page-heading">
        <div className="breadcrumb">
          <Link href="/">Home</Link>
          <ChevronRight size={11} />
          <Link href="/markets">Markets & Companies</Link>
          <ChevronRight size={11} />
          <span>{displayName}</span>
        </div>
        <span className="eyebrow">
          {tag?.tickerSymbol
            ? `${tag.exchange || "NSE"}: ${tag.tickerSymbol}`
            : quote
            ? quote.symbol.replace("_ACTIVE", "")
            : "COMPANY & TOPIC DOSSIER"}
        </span>
        <h1>{displayName}</h1>
        {tag?.description && <p>{tag.description}</p>}

        {quote && (
          <div
            style={{
              display: "inline-flex",
              gap: 18,
              alignItems: "center",
              border: "1px solid var(--line)",
              padding: "12px 18px",
              background: "var(--surface)",
              marginTop: 16,
            }}
          >
            <div>
              <span style={{ fontSize: 10, color: "#777", display: "block" }}>LATEST PRICE</span>
              <strong style={{ fontSize: 22 }}>₹{quote.price}</strong>
            </div>
            <span className={quote.up ? "market-gain" : "market-loss"} style={{ fontSize: 14 }}>
              {quote.up ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
              {quote.changePct}
            </span>
          </div>
        )}
      </div>

      <section style={{ marginBottom: 45 }}>
        <SectionHeading title={`Latest Coverage on ${displayName}`} />
        <CategoryFeed
          articles={stories}
          topics={["All", ...Array.from(new Set(stories.map((s) => s.categoryShort)))]}
        />
      </section>

      <NewsletterSection />
    </main>
  );
}
