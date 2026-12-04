import { NextResponse } from "next/server";
import { asc, desc } from "drizzle-orm";
import { db, authors, categories, tags, mediaAssets } from "@/db";
import { requireStaff } from "@/lib/admin-helpers";

export async function GET() {
  const { errorResponse } = await requireStaff("reporter", "articles");
  if (errorResponse) return errorResponse;
  const [authorRows, categoryRows, tagRows, assets] = await Promise.all([
    db.select({ id: authors.id, name: authors.name, slug: authors.slug }).from(authors).orderBy(asc(authors.name)),
    db.select({ id: categories.id, name: categories.name, shortName: categories.shortName, slug: categories.slug, topics: categories.topics }).from(categories).orderBy(asc(categories.navOrder)),
    db.select({ id: tags.id, name: tags.name, slug: tags.slug, tickerSymbol: tags.tickerSymbol }).from(tags).orderBy(asc(tags.name)),
    db.select({ id: mediaAssets.id, url: mediaAssets.url, altText: mediaAssets.altText, credit: mediaAssets.credit }).from(mediaAssets).orderBy(desc(mediaAssets.createdAt)).limit(200),
  ]);
  return NextResponse.json({ authors: authorRows, categories: categoryRows, tags: tagRows, assets });
}
