import type { Metadata } from "next";
import { searchPublishedArticles } from "@/lib/queries";
import { SearchResults } from "@/components/search-results";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Search",
  alternates: { canonical: "/search" },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const initialResults = await searchPublishedArticles({ q, limit: 40 });

  return (
    <main className="container" id="main-content">
      <div className="page-heading">
        <span className="eyebrow">FIND YOUR PERSPECTIVE</span>
        <h1>Search Corporate News</h1>
        <p>
          Full-text PostgreSQL search across independent reporting, expert analysis, companies and topics.
        </p>
      </div>
      <SearchResults initialQuery={q} initialResults={initialResults} />
    </main>
  );
}
