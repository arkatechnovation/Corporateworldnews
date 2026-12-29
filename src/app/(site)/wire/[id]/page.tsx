import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight, ChevronRight, ExternalLink } from "lucide-react";
import { getNewsWireItems, getPublishedArticles, getWireStory } from "@/lib/queries";
import { buildWireParagraphs, scrapeArticleDetails } from "@/lib/open-data";
import { HeadlineList } from "@/components/article-card";
import { SectionHeading } from "@/components/section-heading";
import { Newsletter } from "@/components/newsletter";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) {
    return { title: "Wire story not found" };
  }
  const story = await getWireStory(Number(id));
  if (!story) return { title: "Wire story not found" };
  return {
    title: `${story.title} | India & World Wire`,
    description: story.summary || `Wire dispatch from ${story.source}.`,
    alternates: {
      canonical: story.articleSlug ? `/article/${story.articleSlug}` : `/wire/${id}`,
    },
    openGraph: {
      title: story.title,
      description: story.summary || `Wire dispatch from ${story.source}.`,
      type: "article",
      publishedTime: story.publishedAt.toISOString(),
      ...(story.imageUrl ? { images: [{ url: story.imageUrl, alt: story.title }] } : {}),
    },
  };
}

export default async function WireStoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numericId = Number(id);
  if (!/^[1-9]\d{0,9}$/.test(id) || numericId > 2147483647) notFound();

  const story = await getWireStory(numericId);
  if (!story) notFound();
  if (story.articleSlug) redirect(`/article/${story.articleSlug}`);

  const [scraped, wireItems, allArticles] = await Promise.all([
    scrapeArticleDetails(story.url, { timeoutMs: 4500, maxParagraphs: 12 }),
    getNewsWireItems(12),
    getPublishedArticles(20),
  ]);

  const coverImage = story.imageUrl || scraped.imageUrl;
  const paragraphs = buildWireParagraphs(story.summary || "", scraped.paragraphs);

  const formattedTime = story.publishedAt.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });

  const moreWire = wireItems.filter((item) => item.id !== numericId).slice(0, 5);
  const mostRead = [...allArticles].sort((a, b) => b.viewCount - a.viewCount).slice(0, 4);

  return (
    <main className="container article-page" id="main-content">
      <header className="article-header">
        <div className="breadcrumb">
          <Link href="/">Home</Link>
          <ChevronRight size={11} />
          <Link href="/wire">India &amp; World Wire</Link>
          <ChevronRight size={11} />
          <span>{story.source}</span>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <Link href="/wire" className="category-label">
            Open Wire <span> / {story.source}</span>
          </Link>
          <span className="format-badge">WIRE DISPATCH</span>
        </div>

        <h1>{story.title}</h1>
        {story.summary && <p className="article-subtitle">{story.summary}</p>}

        <div className="article-byline-row">
          <div className="article-author">
            <div>
              <strong>{story.source}</strong>
              <span>
                <time dateTime={story.publishedAt.toISOString()}>{formattedTime} IST</time>
              </span>
            </div>
          </div>
          <a
            className="gold-button"
            href={story.url}
            target="_blank"
            rel="noreferrer"
          >
            Read full report <ArrowUpRight size={15} />
          </a>
        </div>
      </header>

      {coverImage && (
        <figure className="article-cover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={coverImage} alt={story.title} fetchPriority="high" />
          <figcaption>
            <span>{story.title}</span>
            <span>Source: {story.source}</span>
          </figcaption>
        </figure>
      )}

      <div className="article-reading-grid">
        <div>
          <div className="article-body">
            {paragraphs.length > 0 ? (
              paragraphs.map((para, idx) => <p key={idx}>{para}</p>)
            ) : (
              <p>
                This headline was syndicated via the India &amp; World Wire from{" "}
                <strong>{story.source}</strong>. Open the original publisher report below for the
                complete coverage and market details.
              </p>
            )}

            <div className="key-takeaways">
              <h3>Wire Dispatch Details</h3>
              <ul>
                <li>
                  <strong>Publisher:</strong> {story.source}
                </li>
                <li>
                  <strong>Published:</strong> {formattedTime} IST
                </li>
                <li>
                  <strong>Format:</strong> External wire headline
                </li>
              </ul>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 18 }}>
                <a
                  className="gold-button"
                  href={story.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Read the full report at {story.source} <ExternalLink size={14} />
                </a>
                <Link href="/wire" className="outline-button">
                  <ArrowLeft size={14} /> Back to India &amp; World Wire
                </Link>
              </div>
            </div>
          </div>

          <div className="article-end">
            <span className="small-label">EXPLORE MORE</span>
            <Link href="/wire">India &amp; World Wire</Link>
            <Link href="/markets">Markets</Link>
            <Link href="/corporate">Corporate</Link>
            <Link href="/economy">Economy</Link>
            <Link href="/latest">Latest News</Link>
          </div>
        </div>

        <aside className="article-sidebar">
          {moreWire.length > 0 && (
            <div style={{ marginBottom: 28 }}>
              <SectionHeading title="More on the Wire" href="/wire" />
              <div className="headline-list">
                {moreWire.map((item) => (
                  <article key={item.id}>
                    <span className="eyebrow">{item.source}</span>
                    <h3>
                      <Link href={`/wire/${item.id}`}>{item.title}</Link>
                    </h3>
                  </article>
                ))}
              </div>
            </div>
          )}

          {mostRead.length > 0 && (
            <div>
              <SectionHeading title="Most Read" />
              <HeadlineList articles={mostRead} numbered />
            </div>
          )}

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
    </main>
  );
}
