import { eq } from "drizzle-orm";
import { db, articles } from "@/db";
import { slugify } from "@/lib/utils";

export async function generateUniqueSlug(title: string, externalHint?: string): Promise<string> {
  const base = slugify(title).slice(0, 140) || `news-${Date.now()}`;
  const [existing] = await db
    .select({ id: articles.id })
    .from(articles)
    .where(eq(articles.slug, base))
    .limit(1);

  if (!existing) return base;

  const suffix = externalHint
    ? slugify(externalHint).slice(-8) || Date.now().toString(36)
    : Date.now().toString(36);
  const candidate = `${base.slice(0, 130)}-${suffix}`;

  const [second] = await db
    .select({ id: articles.id })
    .from(articles)
    .where(eq(articles.slug, candidate))
    .limit(1);

  return second ? `${base.slice(0, 120)}-${Date.now()}` : candidate;
}

export function generateSeoMetadata(params: {
  title: string;
  summary: string;
  slug: string;
  categoryName: string;
  sourceName: string;
  imageUrl: string;
}): {
  seoTitle: string;
  seoDescription: string;
  seoCanonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
} {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://corporateworldnews.com").replace(/\/+$/, "");
  const cleanTitle = params.title.replace(/\s+/g, " ").trim();
  const seoTitle = cleanTitle.length > 68 ? `${cleanTitle.slice(0, 65)}...` : cleanTitle;
  const rawDesc = params.summary.replace(/\s+/g, " ").trim() || `${cleanTitle} — ${params.categoryName} report via ${params.sourceName}.`;
  const seoDescription = rawDesc.length > 158 ? `${rawDesc.slice(0, 155)}...` : rawDesc;

  return {
    seoTitle,
    seoDescription,
    seoCanonicalUrl: `${siteUrl}/article/${params.slug}`,
    ogTitle: cleanTitle.slice(0, 190),
    ogDescription: seoDescription,
    ogImageUrl: params.imageUrl.startsWith("http") ? params.imageUrl : `${siteUrl}${params.imageUrl}`,
  };
}
