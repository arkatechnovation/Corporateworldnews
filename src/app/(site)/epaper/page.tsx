import Link from "next/link";
import type { Metadata } from "next";
import { getEpaperArchive, getMarketInstruments, getPublishedArticles } from "@/lib/queries";
import { Brand } from "@/components/brand";
import { PrintButton } from "@/components/print-button";

export const revalidate = 60;
export const metadata: Metadata = { title: "Digital ePaper" };

export default async function EpaperPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; region?: string }>;
}) {
  const { date, region = "india" } = await searchParams;
  const [editions, fallbackArticles, markets] = await Promise.all([
    getEpaperArchive(region === "global" ? "global" : "india"),
    getPublishedArticles(10),
    getMarketInstruments(),
  ]);

  const current =
    (date ? editions.find((e) => e.editionDate === date) : editions[0]) ?? editions[0];

  const lead = current?.leadArticle ?? fallbackArticles[0];
  const featured = current?.featuredArticles.length
    ? current.featuredArticles
    : fallbackArticles.slice(1, 5);

  const formattedDate = current
    ? new Date(`${current.editionDate}T00:00:00+05:30`).toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : new Date().toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      });

  return (
    <main className="container" id="main-content">
      <div className="page-heading">
        <span className="eyebrow">THE DIGITAL EDITION</span>
        <h1>Your daily business perspective.</h1>
        <p>
          A curated print-style edition assembled daily by the Corporate News desk. Browse archives or print a copy.
        </p>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginTop: 18 }}>
          <PrintButton />
          {editions.length > 1 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {editions.slice(0, 7).map((ed) => (
                <Link
                  key={ed.id}
                  href={`/epaper?date=${ed.editionDate}&region=${ed.region}`}
                  className={ed.editionDate === current?.editionDate ? "gold-button" : "outline-button"}
                >
                  {ed.editionDate}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <section className="epaper-issue">
        <Brand />
        <div className="epaper-edition">
          <span>{formattedDate.toUpperCase()}</span>
          <span>{current?.volumeLabel || "INDIA EDITION · VOL. 01"}</span>
          <span>DIGITAL EDITION</span>
        </div>

        <div className="epaper-grid">
          {lead && (
            <div>
              <span className="eyebrow">{lead.kicker || lead.topic}</span>
              <h2>
                <Link href={`/article/${lead.slug}`}>{lead.title}</Link>
              </h2>
              <p>{lead.summary}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={lead.image} alt={lead.imageAlt} />
            </div>
          )}
          <div>
            {featured.map((article) => (
              <article
                key={article.slug}
                style={{ borderBottom: "1px solid var(--line)", padding: "12px 0" }}
              >
                <span className="eyebrow">{article.topic}</span>
                <h3 style={{ fontSize: 22, lineHeight: 1.2, marginTop: 5 }}>
                  <Link href={`/article/${article.slug}`}>{article.title}</Link>
                </h3>
              </article>
            ))}
          </div>
        </div>

        <div className="epaper-bottom">
          <div>
            <h3>Market Intelligence</h3>
            <p>
              {current ? current.marketSummary || "No market summary for this edition." : markets.indices.slice(0, 3).map(row => row.name + " " + row.price + " (" + row.changePct + ")").join(" · ") || "Awaiting market quotes."}
            </p>
          </div>
          <div>
            <h3>The Editor’s Perspective</h3>
            <p>
              {current?.editorsNote ||
                "Independent reporting. Meaningful context. Every day. Corporate News brings clarity to a world of business headlines."}
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
