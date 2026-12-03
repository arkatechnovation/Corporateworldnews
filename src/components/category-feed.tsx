"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Article, Category } from "@/lib/data";
import { ArticleCard } from "@/components/article-card";

export function matchesTopic(article: Article, topic: string) { if (topic === "All") return true; const text = `${article.category} ${article.topic} ${article.title} ${article.summary}`.toLowerCase(); if (text.includes(topic.toLowerCase())) return true; const aliases: Record<string, string[]> = { "Government Policy": ["budget", "tax", "rbi", "policy"], "Innovation": ["ai", "artificial intelligence", "technology"], "Finance": ["bank", "credit", "fund", "investment"], "Entrepreneurship": ["founder", "small business", "msme"], "Global Markets": ["global", "fed", "markets"], "Company News": ["company", "group", "reliance", "tcs", "itc", "adani"] }; return (aliases[topic] || []).some((term) => text.includes(term)); }

export function CategoryFeed({ articles, topics, initialTopic = "All", pageSize = 6 }: { articles: Article[]; topics: string[]; initialTopic?: string; pageSize?: number }) {
  const [topic, setTopic] = useState(topics.includes(initialTopic) ? initialTopic : "All");
  const [page, setPage] = useState(1);
  const filtered = articles.filter((article) => matchesTopic(article, topic));
  const pages = Math.ceil(filtered.length / pageSize);
  const shown = filtered.slice((page - 1) * pageSize, page * pageSize);
  return <div><div className="feed-filters" aria-label="Filter stories">{topics.map((item) => <button key={item} className={topic === item ? "active" : ""} onClick={() => { setTopic(item); setPage(1); }} aria-pressed={topic === item}>{item}</button>)}</div><div className="feed-results">{shown.length ? shown.map((article) => <ArticleCard key={article.slug} article={article} showSummary />) : <div className="empty-state"><Search size={27} /><h3>More perspectives are on the way.</h3><p>Try another topic to discover our latest reporting.</p><button className="outline-button" style={{ marginTop: 16 }} onClick={() => setTopic("All")}>View all stories</button></div>}</div>{pages > 1 && <div className="pagination" aria-label="Pagination"><button disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>{Array.from({ length: pages }, (_, i) => <button key={i} className={page === i + 1 ? "active" : ""} onClick={() => setPage(i + 1)} aria-label={`Page ${i + 1}`} aria-current={page === i + 1 ? "page" : undefined}>{i + 1}</button>)}<button disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight size={16} /></button></div>}</div>;
}
