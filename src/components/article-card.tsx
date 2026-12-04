import { storyHref } from "@/lib/utils";
import Link from "next/link";
import { Clock3, ArrowUpRight } from "lucide-react";
import type { PublicArticle } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CategoryLabel({ article, label }: { article: PublicArticle; label?: string }) {
  return (
    <Link href={`/${article.category}`} className="category-label">
      {label || article.categoryShort || article.category}
    </Link>
  );
}

export function ArticleMeta({ article, author = false }: { article: PublicArticle; author?: boolean }) {
  return (
    <div className="article-meta">
      {author && !article.sourceUrl && (
        <>
          <Link href={`/author/${article.author}`}>{article.authorName}</Link>
          <span className="meta-dot">·</span>
        </>
      )}
      <span>{article.time}</span>
      <span className="meta-dot">·</span>
      {!article.sourceUrl && <Clock3 size={11} />}
      <span>{article.sourceUrl ? article.authorName : `${article.readTime} min read`}</span>
    </div>
  );
}

export function ArticleCard({
  article,
  variant = "standard",
  showSummary = false,
  showMeta = true,
  priority = false,
}: {
  article: PublicArticle;
  variant?: "standard" | "horizontal" | "compact" | "feature" | "text";
  showSummary?: boolean;
  showMeta?: boolean;
  priority?: boolean;
}) {
  return (
    <article className={cn("article-card", `article-card--${variant}`)}>
      {variant !== "text" && (
        <Link href={storyHref(article)} className="article-image" tabIndex={-1} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={article.image}
            alt={article.imageAlt}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={priority ? "high" : "auto"}
          />
          {article.premium && (
            <span className="premium-tag">
              CN <span>PREMIUM</span>
            </span>
          )}
        </Link>
      )}
      <div className="article-card-content">
        <CategoryLabel article={article} />
        <h3>
          <Link href={storyHref(article)}>{article.title}</Link>
        </h3>
        {showSummary && <p className="article-summary">{article.summary}</p>}
        {showMeta && <ArticleMeta article={article} />}
      </div>
    </article>
  );
}

export function HeadlineList({
  articles,
  numbered = false,
}: {
  articles: PublicArticle[];
  numbered?: boolean;
}) {
  return (
    <div className="headline-list">
      {articles.map((article, i) => (
        <article key={article.slug}>
          <div className="headline-row">
            {numbered && <span className="headline-number">{String(i + 1).padStart(2, "0")}</span>}
            <div>
              <CategoryLabel article={article} />
              <h3>
                <Link href={storyHref(article)}>{article.title}</Link>
              </h3>
              <span className="small-meta">{article.time}</span>
            </div>
            <ArrowUpRight size={17} />
          </div>
        </article>
      ))}
    </div>
  );
}
