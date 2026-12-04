"use client";

import { useState } from "react";
import { Search, ArrowRight } from "lucide-react";
import type { PublicArticle } from "@/lib/types";
import { CategoryFeed } from "@/components/category-feed";

export function SearchResults({
  initialQuery,
  initialResults,
}: {
  initialQuery: string;
  initialResults: PublicArticle[];
}) {
  const [query, setQuery] = useState(initialQuery);
  const [submitted, setSubmitted] = useState(initialQuery);
  const [results, setResults] = useState<PublicArticle[]>(initialResults);
  const [format, setFormat] = useState("all");
  const [premiumOnly, setPremiumOnly] = useState(false);
  const [loading, setLoading] = useState(false);

  async function runSearch(nextQ: string, nextFormat = format, nextPremium = premiumOnly) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (nextQ.trim()) params.set("q", nextQ.trim());
      if (nextFormat !== "all") params.set("format", nextFormat);
      if (nextPremium) params.set("premium", "true");
      params.set("limit", "40");

      const res = await fetch(`/api/search?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setResults(Array.isArray(data.results) ? data.results : []);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="search-page">
      <form
        className="search-page-form"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(query);
          window.history.replaceState(null, "", `/search?q=${encodeURIComponent(query)}`);
          void runSearch(query);
        }}
      >
        <Search size={20} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search news, companies, topics…"
          aria-label="Search stories"
        />
        <button className="gold-button" type="submit" disabled={loading}>
          {loading ? "Searching…" : "Search"} <ArrowRight size={16} />
        </button>
      </form>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
        <select
          aria-label="Filter by story format"
          value={format}
          onChange={(e) => {
            setFormat(e.target.value);
            void runSearch(submitted, e.target.value, premiumOnly);
          }}
          style={{ border: "1px solid var(--line)", padding: "6px 10px", fontSize: 12 }}
        >
          <option value="all">All formats</option>
          <option value="news">News</option>
          <option value="analysis">Analysis</option>
          <option value="explainer">Explainer</option>
          <option value="interview">Interview</option>
          <option value="opinion">Opinion</option>
        </select>

        <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12 }}>
          <input
            type="checkbox"
            checked={premiumOnly}
            onChange={(e) => {
              setPremiumOnly(e.target.checked);
              void runSearch(submitted, format, e.target.checked);
            }}
          />
          Premium stories only
        </label>
      </div>

      <p className="search-count">
        {loading
          ? "Searching PostgreSQL full-text index…"
          : submitted
          ? `${results.length} stories found for “${submitted}”`
          : `Showing ${results.length} recent stories from across our newsroom`}
      </p>

      <CategoryFeed
        key={`${submitted}-${format}-${premiumOnly}-${results.length}`}
        articles={results}
        topics={["All", "Corporate", "Markets", "Technology", "Startups", "Economy", "Industries"]}
      />
    </div>
  );
}
