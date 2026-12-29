import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight, Radio } from "lucide-react";
import { OpenNewsWireBand } from "@/components/macro-wire-widgets";
import { getNewsWireItems, getLiveBlogs } from "@/lib/queries";
import { formatRelativeTimeClient } from "@/lib/utils";
import { NewsletterSection } from "@/components/newsletter";

export const revalidate = 15;
export const metadata: Metadata = {
  title: "Live Coverage",
  alternates: { canonical: "/live" },
};

export default async function LiveIndexPage() {
  const [blogs, wire] = await Promise.all([getLiveBlogs(), getNewsWireItems(40)]);

  return (
    <main className="container" id="main-content">
      <div className="page-heading">
        <span className="eyebrow">REAL-TIME DESK</span>
        <h1>Live Coverage & Market Streams</h1>
        <p>Minute-by-minute newsroom updates across Dalal Street, RBI policy, earnings and major corporate developments.</p>
      </div>

      <div style={{ display: "grid", gap: 18, marginBottom: 45 }}>
        {blogs.map((blog) => (
          <article
            key={blog.id}
            className={blog.imageUrl ? "live-blog-card" : undefined}
            style={{
              border: "1px solid var(--line)",
              padding: 24,
              display: "grid",
              gap: 24,
              alignItems: "center",
            }}
          >
            {blog.imageUrl && (
              <Link href={`/live/${blog.slug}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={blog.imageUrl}
                  alt={blog.title}
                  style={{ width: "100%", height: 170, objectFit: "cover" }}
                />
              </Link>
            )}
            <div>
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 8 }}>
                <span className="live-pill">
                  <Radio size={11} /> {blog.status.toUpperCase()}
                </span>
                <span style={{ fontSize: 11, color: "#777" }}>
                  {blog.entries.length} updates · Updated {formatRelativeTimeClient(blog.updatedAtIso)}
                </span>
              </div>
              <h2 style={{ fontSize: 28, lineHeight: 1.15, marginBottom: 10 }}>
                <Link href={`/live/${blog.slug}`}>{blog.title}</Link>
              </h2>
              <p style={{ fontSize: 13, color: "#666", marginBottom: 14 }}>{blog.summary}</p>
              <Link href={`/live/${blog.slug}`} className="text-link">
                Open live stream <ArrowUpRight size={15} />
              </Link>
            </div>
          </article>
        ))}
      </div>

      <OpenNewsWireBand items={wire} showAll />
      <NewsletterSection />
    </main>
  );
}
