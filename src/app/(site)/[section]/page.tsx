import { storyHref } from "@/lib/utils";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { getCategories, getFrontPageStories, getStaticPagesMap } from "@/lib/queries";
import { CategoryFeed } from "@/components/category-feed";
import { ArticleMeta, CategoryLabel, HeadlineList } from "@/components/article-card";
import { SectionHeading } from "@/components/section-heading";
import { informationPages } from "@/lib/pages";
import { NewsletterSection } from "@/components/newsletter";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  const [categories, pagesMap] = await Promise.all([getCategories(), getStaticPagesMap()]);
  const cat = categories.find((c) => c.slug === section);
  const title =
    cat?.name ||
    pagesMap[section]?.title ||
    (section === "latest"
      ? "Latest News"
      : section === "trending"
      ? "Trending News"
      : section === "premium"
      ? "Premium Stories"
      : "Corporate News");
  return {
    title,
    alternates: { canonical: `/${section}` },
  };
}

export default async function SectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ topic?: string }>;
}) {
  const { section } = await params;
  const { topic } = await searchParams;
  const [categories, allArticles, pagesMap] = await Promise.all([
    getCategories(),
    getFrontPageStories(),
    getStaticPagesMap(),
  ]);

  const category = categories.find((c) => c.slug === section);
  const info = pagesMap[section];

  if (info) {
    return (
      <main className="container" id="main-content">
        <div className="page-heading">
          <span className="eyebrow">{info.eyebrow}</span>
          <h1>{info.title}</h1>
          <p>{info.introduction}</p>
        </div>
        <div className="info-layout">
          <aside className="info-sidebar">
            <h3>Corporate News</h3>
            {Object.entries(informationPages).map(([slug, page]) => (
              <Link href={`/${slug}`} target="_blank" rel="noopener noreferrer" key={slug}>{page.title}</Link>
            ))}
          </aside>
          <div className="info-content">
            {info.sections.map((item) => (
              <section key={item.title}>
                <h2>{item.title}</h2>
                <p>{item.text}</p>
              </section>
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (!category && !["latest", "trending", "premium"].includes(section)) {
    notFound();
  }

  const title =
    category?.name ||
    (section === "latest"
      ? "Latest News"
      : section === "trending"
      ? "Trending News"
      : "Premium Stories");

  const description =
    category?.description ||
    (section === "latest"
      ? "The latest developments from across Indian and global business. Fresh perspectives, as the stories unfold."
      : section === "trending"
      ? "The stories driving the conversation. Discover what business leaders and informed readers are reading now."
      : "Exclusive reporting, deep analysis and the perspectives that take you beyond the headlines.");

  const source = category
    ? allArticles.filter((a) => a.category === section)
    : section === "premium"
    ? allArticles.filter((a) => a.premium)
    : allArticles;

  const stories =
    section === "trending"
      ? [...source].sort((a, b) => b.viewCount - a.viewCount || b.readTime - a.readTime)
      : source;

  const featured = stories[0];
  const feedStories =
    featured && stories.length > 1
      ? stories.filter((s) => s.id !== featured.id)
      : stories;
  const topics = category?.topics.length
    ? category.topics
    : ["All", ...categories.map((c) => c.short)];

  const mostReadSidebar = allArticles
    .filter((a) => a.id !== featured?.id)
    .slice(0, 5);
  const mostReadIds = new Set(mostReadSidebar.map((a) => a.id));

  const trendingSidebar = [...allArticles]
    .filter((a) => a.id !== featured?.id && !mostReadIds.has(a.id))
    .sort((a, b) => b.viewCount - a.viewCount)
    .slice(0, 4);

  return (
    <main className="container" id="main-content">
      <div className="page-heading">
        <div className="breadcrumb">
          <Link href="/">Home</Link>
          <ChevronRight size={11} />
          <span>{title}</span>
        </div>
        <span className="eyebrow">
          {section === "premium"
            ? "THE CORPORATE NEWS PREMIUM EDIT"
            : "INDEPENDENT JOURNALISM. INFORMED PERSPECTIVES."}
        </span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>

      {featured && (
        <section className={`category-feature category-feature--${section}`}>
          <div className="category-feature-copy">
            <CategoryLabel article={featured} />
            <h2>
              <Link href={storyHref(featured)}>{featured.title}</Link>
            </h2>
            <p>{featured.summary}</p>
            <ArticleMeta article={featured} author />
            <Link className="text-link" href={storyHref(featured)}>
              Read the full story <ArrowUpRight size={16} />
            </Link>
          </div>
          <Link href={storyHref(featured)} className="category-feature-image">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={featured.image} alt={featured.imageAlt} fetchPriority="high" />
          </Link>
        </section>
      )}

      <div className="category-body">
        <section>
          <SectionHeading
            title={section === "premium" ? "Exclusive Reporting" : "Latest Stories"}
          />
          <CategoryFeed
            key={`${section}-${topic || "All"}`}
            articles={feedStories}
            topics={topics}
            initialTopic={topic}
          />
        </section>
        <aside className="category-sidebar">
          <SectionHeading title="Most Read" />
          <HeadlineList articles={mostReadSidebar} numbered />
          <div style={{ marginTop: 25 }}>
            <SectionHeading title="Trending Stories" href="/trending" />
            <HeadlineList articles={trendingSidebar} />
          </div>
        </aside>
      </div>
      <NewsletterSection />
    </main>
  );
}
