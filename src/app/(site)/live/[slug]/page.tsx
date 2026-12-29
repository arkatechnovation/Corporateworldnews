import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import { getLiveBlogBySlug, getPublishedArticles } from "@/lib/queries";
import { LiveBlogStream } from "@/components/live-blog-stream";
import { SectionHeading } from "@/components/section-heading";
import { HeadlineList } from "@/components/article-card";
import { Newsletter } from "@/components/newsletter";

export const revalidate = 15;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const blog = await getLiveBlogBySlug(slug);
  if (!blog) return { title: "Live coverage not found" };
  return {
    title: blog.title,
    description: blog.summary,
    alternates: { canonical: `/live/${blog.slug}` },
  };
}

export default async function LiveBlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [blog, latestArticles] = await Promise.all([
    getLiveBlogBySlug(slug),
    getPublishedArticles(10),
  ]);
  if (!blog) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LiveBlogPosting",
    headline: blog.title,
    description: blog.summary,
    coverageStartTime: blog.startedAtIso,
  };

  return (
    <main className="container" id="main-content">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="page-heading">
        <div className="breadcrumb">
          <Link href="/">Home</Link>
          <ChevronRight size={11} />
          <Link href="/live">Live Updates</Link>
          <ChevronRight size={11} />
          <span>{blog.categoryName || "Live Desk"}</span>
        </div>
        <span className="eyebrow">MINUTE-BY-MINUTE COVERAGE</span>
        <h1>{blog.title}</h1>
        <p>{blog.summary}</p>
      </div>

      <div className="category-body">
        <section>
          <LiveBlogStream initialBlog={blog} />
        </section>
        <aside className="category-sidebar">
          <SectionHeading title="Top Stories" />
          <HeadlineList articles={latestArticles.slice(0, 5)} numbered />
          <div className="sidebar-newsletter">
            <span className="eyebrow">THE DAILY BRIEFING</span>
            <h3>
              Stay Informed.
              <br />
              Stay Ahead.
            </h3>
            <p>Get market alerts and deep dives directly in your inbox.</p>
            <Newsletter compact />
          </div>
        </aside>
      </div>
    </main>
  );
}
