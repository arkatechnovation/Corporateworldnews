import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getAuthors, getPublishedArticles } from "@/lib/queries";
import { CategoryFeed } from "@/components/category-feed";
import { SectionHeading } from "@/components/section-heading";

export const revalidate = 120;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const allAuthors = await getAuthors();
  return {
    title: allAuthors.find((a) => a.slug === slug)?.name || "Author",
    alternates: { canonical: `/author/${slug}` },
  };
}

export default async function AuthorPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [allAuthors, allArticles] = await Promise.all([
    getAuthors(),
    getPublishedArticles(120),
  ]);
  const author = allAuthors.find((a) => a.slug === slug);
  if (!author) notFound();

  const stories = allArticles.filter((a) => a.author === slug);

  return (
    <main className="container" id="main-content">
      <div className="author-profile">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={author.image} alt={author.name} />
        <div>
          <span className="eyebrow">{author.role}</span>
          <h1>{author.name}</h1>
          <p>{author.bio}</p>
        </div>
      </div>
      <section className="editorial-section">
        <SectionHeading title={`Latest from ${author.name.split(" ")[0]}`} />
        <CategoryFeed
          articles={stories}
          topics={["All", ...Array.from(new Set(stories.map((a) => a.topic)))]}
        />
      </section>
      <div style={{ height: 45 }} />
    </main>
  );
}
