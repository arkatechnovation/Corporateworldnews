import type { Metadata } from "next";
import { SearchResults } from "@/components/search-results";
export const metadata: Metadata = { title: "Search" };
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) { const { q } = await searchParams; return <main className="container" id="main-content"><div className="page-heading"><span className="eyebrow">FIND YOUR PERSPECTIVE</span><h1>Search Corporate News</h1><p>Explore independent reporting, expert analysis and the stories shaping business.</p></div><SearchResults initialQuery={q || ""} /></main>; }
