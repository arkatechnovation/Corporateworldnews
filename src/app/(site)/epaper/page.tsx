import Link from "next/link";
import type { Metadata } from "next";
import { getEpaperArchive, getMarketInstruments, getPublishedArticles } from "@/lib/queries";
import { EpaperFlipbook } from "@/components/epaper-flipbook";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Digital ePaper",
  alternates: { canonical: "/epaper" },
};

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

      <EpaperFlipbook
        formattedDate={formattedDate}
        volumeLabel={current?.volumeLabel || "INDIA EDITION · VOL. 01"}
        lead={lead}
        featured={featured}
        extraArticles={fallbackArticles.slice(4, 10)}
        marketSummary={
          current
            ? current.marketSummary || "No market summary for this edition."
            : markets.indices
                .slice(0, 3)
                .map((row) => `${row.name} ${row.price} (${row.changePct})`)
                .join(" · ") || "Awaiting market quotes."
        }
        editorsNote={
          current?.editorsNote ||
          "Independent reporting. Meaningful context. Every day. Corporate News brings clarity to a world of business headlines."
        }
      />
    </main>
  );
}
