"use client";
import { useState } from "react";
import { Search, ArrowRight } from "lucide-react";
import { articles } from "@/lib/data";
import { searchMatches } from "@/lib/utils";
import { CategoryFeed } from "@/components/category-feed";

export function SearchResults({ initialQuery }: { initialQuery: string }) { const [query, setQuery] = useState(initialQuery); const [submitted, setSubmitted] = useState(initialQuery); const results = articles.filter((a) => searchMatches(`${a.title} ${a.summary} ${a.topic} ${a.category}`, submitted)); return <div className="search-page"><form className="search-page-form" onSubmit={(e) => { e.preventDefault(); setSubmitted(query); window.history.replaceState(null, "", `/search?q=${encodeURIComponent(query)}`); }}><Search size={20} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search news, companies, topics…" aria-label="Search stories" /><button className="gold-button" type="submit">Search <ArrowRight size={16} /></button></form><p className="search-count">{submitted ? `${results.length} stories found for “${submitted}”` : `Explore ${articles.length} stories from across our newsroom`}</p><CategoryFeed key={submitted} articles={results} topics={["All", "Corporate", "Markets", "Technology", "Startups", "Economy", "Industries"]} /></div>; }
