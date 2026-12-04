import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getWireStory } from "@/lib/queries";

export default async function WireStoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  const story = await getWireStory(Number(id));
  if (!story) notFound();
  if (story.articleSlug) redirect(`/article/${story.articleSlug}`);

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
        {story.summary && <p>{story.summary}</p>}
        {story.imageUrl && <figure className="article-cover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={story.imageUrl} alt="" />
        </figure>}
        <a className="text-link" href={story.url} target="_blank" rel="noreferrer">
          Read the full report at {story.source}
        </a>
      </article>
    </main>
  );
}
