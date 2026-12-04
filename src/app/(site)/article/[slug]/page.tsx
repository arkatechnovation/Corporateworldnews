import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowUpRight, ChevronRight, AlertCircle } from "lucide-react";
import { getArticleBySlugOrRedirect, getPublishedArticles, formatIstDateTime } from "@/lib/queries";
import { getReaderSession } from "@/lib/auth";
import { ArticleTools } from "@/components/article-tools";
import { ArticleViewTracker } from "@/components/article-view-tracker";
import { ReadingProgress } from "@/components/reading-progress";
import { ArticleCard, HeadlineList } from "@/components/article-card";
import { SectionHeading } from "@/components/section-heading";
import { Newsletter } from "@/components/newsletter";
import { ArticleBlockRenderer } from "@/components/article-blocks";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { article } = await getArticleBySlugOrRedirect(slug);
  if (!article) return { title: "Story not found" };
  return {
    title: article.title,
    description: article.summary,
    openGraph: {
      title: article.title,
      description: article.summary,
      type: "article",
      publishedTime: article.publishedAtIso,
      modifiedTime: article.updatedAtIso,
      images: [{ url: article.image, alt: article.imageAlt }],
    },
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ article, redirectSlug }, allArticles, reader] = await Promise.all([
    getArticleBySlugOrRedirect(slug),
    getPublishedArticles(60),
    getReaderSession(),
  ]);

  if (redirectSlug) {
    redirect(`/article/${redirectSlug}`);
  }
  if (!article) notFound();

  const related = allArticles
    .filter((a) => a.category === article.category && a.slug !== slug)
    .slice(0, 4);
  const inline =
    allArticles.find((a) => a.category === article.category && a.slug !== slug) ||
    allArticles[1] ||
    null;
  const authorStories = allArticles
    .filter((a) => a.author === article.author && a.slug !== slug)
    .slice(0, 3);
  const mostRead = [...allArticles]
    .filter((a) => a.slug !== slug)
    .sort((a, b) => b.viewCount - a.viewCount)
    .slice(0, 4);

  const isLocked = article.premium && reader?.tier !== "premium";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.summary,
    image: [article.image],
    datePublished: article.publishedAtIso,
    dateModified: article.updatedAtIso,
    author: [{ "@type": "Person", name: article.authorName }],
    publisher: { "@type": "Organization", name: "Corporate News" },
  };

  return (
    <main id="main-content" className="container article-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ReadingProgress />
      <ArticleViewTracker slug={slug} />
      <header className="article-header">
        <div className="breadcrumb">
          <Link href="/">Home</Link>
          <ChevronRight size={11} />
          <Link href={`/${article.category}`}>{article.categoryName}</Link>
          <ChevronRight size={11} />
          <span>{article.topic}</span>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <Link href={`/${article.category}`} className="category-label">
            {article.categoryName} <span> / {article.topic}</span>
          </Link>
          <span className="format-badge">{article.format.toUpperCase()}</span>
          {article.premium && <span className="exclusive-label">PREMIUM</span>}
        </div>

        <h1>{article.title}</h1>
        <p className="article-subtitle">{article.summary}</p>

        <div className="article-byline-row">
          <div className="article-author">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={article.authorImage} alt={article.authorName} />
            <div>
              <Link href={`/author/${article.author}`}>By {article.authorName}</Link>
              <span>
                {formatIstDateTime(article.updatedAtIso)} · {article.readTime} min read
              </span>
            </div>
          </div>
          <ArticleTools slug={slug} title={article.title} summary={article.summary} />
        </div>

        {article.correctionNote && (
          <div className="correction-box" role="note">
            <AlertCircle size={15} />
            <div>
              <strong>Correction / Update Note: </strong>
              <span>{article.correctionNote}</span>
            </div>
          </div>
        )}
      </header>

      <figure className="article-cover">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={article.image} alt={article.imageAlt} fetchPriority="high" />
        <figcaption>
          <span>{article.imageCaption || `${article.imageAlt}. Editorial coverage.`}</span>
          <span>{article.imageCredit || "Photography: Pexels"}</span>
        </figcaption>
      </figure>

      <div className="article-reading-grid">
        <div>
          <ArticleBlockRenderer
            doc={article.contentBlocks}
            keyTakeaways={article.keyTakeaways}
            inlineStory={inline}
            locked={isLocked}
          />

          <div className="article-end">
            <span className="small-label">EXPLORE MORE</span>
            <Link href={`/${article.category}`}>{article.categoryShort}</Link>
            <Link href={`/${article.category}?topic=${encodeURIComponent(article.topic)}`}>
              {article.topic}
            </Link>
            {article.tags.map((tg) => (
              <Link
                key={tg.slug}
                href={
                  tg.tickerSymbol
                    ? `/company/${tg.tickerSymbol.toLowerCase()}`
                    : `/company/${tg.slug}`
                }
              >
                {tg.tickerSymbol ? `${tg.name} (${tg.tickerSymbol})` : tg.name}
              </Link>
            ))}
            <Link href="/latest">Latest News</Link>
          </div>

          <div className="author-bio">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={article.authorImage} alt={article.authorName} loading="eager" />
            <div>
              <span className="small-label">ABOUT THE AUTHOR</span>
              <h3>
                <Link href={`/author/${article.author}`}>{article.authorName}</Link>
              </h3>
              <p>{article.authorBio}</p>
              <Link href={`/author/${article.author}`} className="text-link">
                More from {article.authorName.split(" ")[0]} <ArrowUpRight size={13} />
              </Link>
            </div>
          </div>
        </div>

        <aside className="article-sidebar">
          <SectionHeading title="Most Read" />
          <HeadlineList articles={mostRead} numbered />
          <div style={{ marginTop: 25 }}>
            <SectionHeading title="Trending Now" />
            <HeadlineList
              articles={allArticles.filter((a) => a.category !== article.category).slice(0, 3)}
            />
          </div>
          <div className="sidebar-newsletter">
            <span className="eyebrow">THE DAILY BRIEFING</span>
            <h3>
              Stay Informed.
              <br />
              Stay Ahead.
            </h3>
            <p>The stories that matter, delivered to your inbox.</p>
            <Newsletter compact />
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="article-related">
          <SectionHeading title={`More from ${article.categoryShort}`} href={`/${article.category}`} />
          <div className="related-grid">
            {related.map((a) => (
              <ArticleCard key={a.slug} article={a} />
            ))}
          </div>
        </section>
      )}

      {authorStories.length > 0 && (
        <section className="article-related">
          <SectionHeading title={`More by ${article.authorName}`} href={`/author/${article.author}`} />
          <div className="related-grid">
            {authorStories.map((a) => (
              <ArticleCard key={a.slug} article={a} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
