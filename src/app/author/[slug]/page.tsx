import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { authors, articles } from "@/lib/data";
import { CategoryFeed } from "@/components/category-feed";
import { SectionHeading } from "@/components/section-heading";
export function generateStaticParams() { return authors.map((author) => ({ slug: author.slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> { const { slug } = await params; return { title: authors.find((a) => a.slug === slug)?.name || "Author" }; }
export default async function AuthorPage({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; const author = authors.find((a) => a.slug === slug); if (!author) notFound(); const stories = articles.filter((a) => a.author === slug); return <main className="container" id="main-content"><div className="author-profile"><img src={author.image} alt={author.name} /><div><span className="eyebrow">{author.role}</span><h1>{author.name}</h1><p>{author.bio}</p></div></div><section className="editorial-section"><SectionHeading title={`Latest from ${author.name.split(" ")[0]}`} /><CategoryFeed articles={stories} topics={["All", ...Array.from(new Set(stories.map((a) => a.topic)))]} /></section><div style={{ height: 45 }} /></main>; }
