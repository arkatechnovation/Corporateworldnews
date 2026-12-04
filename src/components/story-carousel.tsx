"use client";
import { useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { PublicArticle } from "@/lib/types";
import { ArticleCard } from "@/components/article-card";

export function StoryCarousel({ articles }: { articles: PublicArticle[] }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="story-carousel">
      <div className="carousel-controls">
        <button
          className="icon-button"
          onClick={() => ref.current?.scrollBy({ left: -340, behavior: "smooth" })}
          aria-label="Previous stories"
        >
          <ArrowLeft size={18} />
        </button>
        <button
          className="icon-button"
          onClick={() => ref.current?.scrollBy({ left: 340, behavior: "smooth" })}
          aria-label="Next stories"
        >
          <ArrowRight size={18} />
        </button>
      </div>
      <div className="carousel-track" ref={ref}>
        {articles.map((article) => (
          <ArticleCard key={article.slug} article={article} showSummary />
        ))}
      </div>
    </div>
  );
}
