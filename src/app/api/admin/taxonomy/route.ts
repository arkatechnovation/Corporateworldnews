import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db, authors, categories, tags } from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireStaff("reporter", "taxonomy");
  if (errorResponse) return errorResponse;

  const [authorRows, categoryRows, tagRows] = await Promise.all([
    db.select().from(authors).orderBy(asc(authors.id)),
    db.select().from(categories).orderBy(asc(categories.navOrder), asc(categories.id)),
    db.select().from(tags).orderBy(asc(tags.name)),
  ]);

  return NextResponse.json({
    authors: authorRows,
    categories: categoryRows,
    tags: tagRows,
  });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireStaff("editor", "taxonomy");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();

    if (body.kind === "author") {
      const name = String(body.name || "").trim();
      const roleTitle = String(body.roleTitle || "").trim();
      const bio = String(body.bio || "").trim();
      const image = String(body.image || "").trim();
      if (!name || !roleTitle || !bio || !image) {
        return NextResponse.json({ error: "All author fields are required." }, { status: 400 });
      }
      const [created] = await db
        .insert(authors)
        .values({
          slug: slugify(body.slug || name),
          name,
          roleTitle,
          bio,
          image,
          email: body.email || null,
        })
        .returning();

      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "author.create",
        entityType: "author",
        entityId: created.id,
      });
      invalidateNewsroomCache([CACHE_TAGS.authors, CACHE_TAGS.articles], ["/"]);
      return NextResponse.json({ author: created }, { status: 201 });
    }

    if (body.kind === "category") {
      const name = String(body.name || "").trim();
      const shortName = String(body.shortName || "").trim();
      const description = String(body.description || "").trim();
      if (!name || !shortName || !description) {
        return NextResponse.json({ error: "Category name, short label, and description required." }, { status: 400 });
      }
      const topics = Array.isArray(body.topics)
        ? body.topics
        : String(body.topics || "All")
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);

      const [created] = await db
        .insert(categories)
        .values({
          slug: slugify(body.slug || shortName),
          name,
          shortName,
          description,
          topics: topics.includes("All") ? topics : ["All", ...topics],
          navOrder: Number(body.navOrder || 10),
        })
        .returning();

      invalidateNewsroomCache([CACHE_TAGS.categories, CACHE_TAGS.home], ["/"]);
      return NextResponse.json({ category: created }, { status: 201 });
    }

    if (body.kind === "tag") {
      const name = String(body.name || "").trim();
      if (!name) return NextResponse.json({ error: "Tag name required." }, { status: 400 });
      const [created] = await db
        .insert(tags)
        .values({
          slug: slugify(body.slug || body.tickerSymbol || name),
          name,
          type: body.type || "topic",
          tickerSymbol: body.tickerSymbol ? String(body.tickerSymbol).toUpperCase() : null,
          exchange: body.exchange || null,
          description: body.description || null,
        })
        .returning();

      invalidateNewsroomCache([CACHE_TAGS.tags, CACHE_TAGS.articles], ["/"]);
      return NextResponse.json({ tag: created }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid taxonomy type." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save taxonomy item." },
      { status: 500 }
    );
  }
}
