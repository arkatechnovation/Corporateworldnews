import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, articles, readerBookmarks } from "@/db";
import { getReaderSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getReaderSession();
  if (!session) return NextResponse.json({ slugs: [] });

  const rows = await db
    .select({ slug: articles.slug })
    .from(readerBookmarks)
    .innerJoin(articles, eq(readerBookmarks.articleId, articles.id))
    .where(eq(readerBookmarks.readerId, session.id));

  return NextResponse.json({ slugs: rows.map((r) => r.slug) });
}

export async function POST(request: Request) {
  const session = await getReaderSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to sync bookmarks across devices." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const slug = typeof body.slug === "string" ? body.slug.trim() : "";
    if (!slug) return NextResponse.json({ error: "Article slug is required." }, { status: 400 });

    const [article] = await db
      .select({ id: articles.id })
      .from(articles)
      .where(eq(articles.slug, slug))
      .limit(1);

    if (!article) return NextResponse.json({ error: "Article not found." }, { status: 404 });

    const [existing] = await db
      .select()
      .from(readerBookmarks)
      .where(and(eq(readerBookmarks.readerId, session.id), eq(readerBookmarks.articleId, article.id)))
      .limit(1);

    let saved = false;
    if (existing) {
      await db
        .delete(readerBookmarks)
        .where(and(eq(readerBookmarks.readerId, session.id), eq(readerBookmarks.articleId, article.id)));
      saved = false;
    } else {
      await db.insert(readerBookmarks).values({ readerId: session.id, articleId: article.id });
      saved = true;
    }

    const all = await db
      .select({ slug: articles.slug })
      .from(readerBookmarks)
      .innerJoin(articles, eq(readerBookmarks.articleId, articles.id))
      .where(eq(readerBookmarks.readerId, session.id));

    return NextResponse.json({ saved, slugs: all.map((r) => r.slug) });
  } catch {
    return NextResponse.json({ error: "Failed to toggle bookmark." }, { status: 500 });
  }
}
