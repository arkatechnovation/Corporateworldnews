import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { db, articles, authors, categories, readers, newsletterSubscribers } from "@/db";
import { requireStaff } from "@/lib/admin-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireStaff("reporter", "dashboard");
  if (errorResponse) return errorResponse;

  const [
    articleStats,
    topArticles,
    authorProductivity,
  ] = await Promise.all([
    db
      .select({
        totalArticles: sql<number>`count(*)::int`,
        publishedArticles: sql<number>`count(*) filter (where ${articles.status} = 'published')::int`,
        totalViews: sql<number>`coalesce(sum(${articles.viewCount}), 0)::int`,
      })
      .from(articles),
    db
      .select({
        id: articles.id,
        slug: articles.slug,
        title: articles.title,
        viewCount: articles.viewCount,
        isPremium: articles.isPremium,
        publishedAt: articles.publishedAt,
        authorName: authors.name,
        categoryName: categories.name,
      })
      .from(articles)
      .innerJoin(authors, eq(articles.authorId, authors.id))
      .innerJoin(categories, eq(articles.categoryId, categories.id))
      .where(eq(articles.status, "published"))
      .orderBy(desc(articles.viewCount))
      .limit(12),
    db
      .select({
        authorId: authors.id,
        authorName: authors.name,
        roleTitle: authors.roleTitle,
        articleCount: sql<number>`count(${articles.id})::int`,
        totalViews: sql<number>`coalesce(sum(${articles.viewCount}), 0)::int`,
      })
      .from(authors)
      .leftJoin(articles, eq(articles.authorId, authors.id))
      .groupBy(authors.id, authors.name, authors.roleTitle)
      .orderBy(desc(sql`coalesce(sum(${articles.viewCount}), 0)`)),
  ]);
  const [
    categoryStats,
    readerStats,
    subscriberSources,
  ] = await Promise.all([
    db
      .select({
        categoryId: categories.id,
        categoryName: categories.name,
        articleCount: sql<number>`count(${articles.id})::int`,
        totalViews: sql<number>`coalesce(sum(${articles.viewCount}), 0)::int`,
      })
      .from(categories)
      .leftJoin(articles, eq(articles.categoryId, categories.id))
      .groupBy(categories.id, categories.name)
      .orderBy(desc(sql`coalesce(sum(${articles.viewCount}), 0)`)),
    db
      .select({
        totalReaders: sql<number>`count(*)::int`,
        premiumReaders: sql<number>`count(*) filter (where ${readers.tier} = 'premium')::int`,
      })
      .from(readers),
    db
      .select({
        source: newsletterSubscribers.source,
        count: sql<number>`count(*)::int`,
      })
      .from(newsletterSubscribers)
      .groupBy(newsletterSubscribers.source)
      .orderBy(desc(sql`count(*)`)),
  ]);

  const aStats = articleStats[0] || { totalArticles: 0, publishedArticles: 0, totalViews: 0 };
  const rStats = readerStats[0] || { totalReaders: 0, premiumReaders: 0 };
  const totalSubscribers = subscriberSources.reduce((acc, row) => acc + row.count, 0);
  const conversionRate =
    rStats.totalReaders > 0 ? Number(((rStats.premiumReaders / rStats.totalReaders) * 100).toFixed(1)) : 0;

  return NextResponse.json({
    kpis: {
      totalViews: aStats.totalViews,
      publishedArticles: aStats.publishedArticles,
      totalArticles: aStats.totalArticles,
      totalReaders: rStats.totalReaders,
      premiumReaders: rStats.premiumReaders,
      conversionRate,
      totalSubscribers,
    },
    topArticles,
    authorProductivity,
    categoryStats,
    subscriberSources,
  });
}
