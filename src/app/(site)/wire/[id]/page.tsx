import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { getWireStory } from "@/lib/queries";

export default async function WireStoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  const story = await getWireStory(Number(id));
  if (!story) notFound();
  if (story.articleSlug) redirect(`/article/${story.articleSlug}`);

  const safeExternalUrl = !/\brbi\b|reserve bank of india/i.test(story.source) && /^https?:\/\//i.test(story.url) ? story.url : null;

  return (
    <main className="container" id="main-content">
      <article className="page-heading" style={{ maxWidth: "72ch" }}>
        <Link href="/wire" className="text-link">← India &amp; World Wire</Link>
        <div className="eyebrow" style={{ marginTop: 24 }}>
          {story.source} · <time dateTime={story.publishedAt.toISOString()}>
            {story.publishedAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })} IST
          </time>
        </div>
        <h1>{story.title}</h1>
        <div className="source-attribution-box" style={{ marginTop: 24, padding: "14px 16px", border: "1px solid var(--border)", borderRadius: 6, background: "var(--surface-alt, #f8fafc)" }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>Source Attribution: {story.source}</div>
          {safeExternalUrl && (
            <a
              href={safeExternalUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="text-link"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 10, fontSize: 13 }}
            >
              Read original release at {story.source} <ExternalLink size={13} />
            </a>
          )}
        </div>
      </article>
    </main>
  );
}
