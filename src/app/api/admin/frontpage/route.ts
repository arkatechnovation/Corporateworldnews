import { NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, homepageSlots, articles, categories } from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

const saveSlotsSchema = z.object({
  edition: z.enum(["india", "global"]).default("india"),
  zone: z.string().trim().min(1),
  items: z.array(
    z.object({
      articleId: z.number().int().positive(),
      customHeadline: z.string().trim().optional().nullable(),
      customSummary: z.string().trim().optional().nullable(),
    })
  ),
});

export async function GET(request: Request) {
  const { errorResponse } = await requireStaff("reporter", "frontpage");
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const edition = searchParams.get("edition") === "global" ? "global" : "india";

  const [slots, candidateArticles] = await Promise.all([
    db
      .select({
        id: homepageSlots.id,
        edition: homepageSlots.edition,
        zone: homepageSlots.zone,
        position: homepageSlots.position,
        articleId: homepageSlots.articleId,
        customHeadline: homepageSlots.customHeadline,
        customSummary: homepageSlots.customSummary,
        articleTitle: articles.title,
        articleSlug: articles.slug,
        categoryShort: categories.shortName,
      })
      .from(homepageSlots)
      .innerJoin(articles, eq(homepageSlots.articleId, articles.id))
      .innerJoin(categories, eq(articles.categoryId, categories.id))
      .where(eq(homepageSlots.edition, edition))
      .orderBy(asc(homepageSlots.zone), asc(homepageSlots.position)),
    db
      .select({
        id: articles.id,
        slug: articles.slug,
        title: articles.title,
        summary: articles.summary,
        categoryShort: categories.shortName,
        publishedAt: articles.publishedAt,
      })
      .from(articles)
      .innerJoin(categories, eq(articles.categoryId, categories.id))
      .where(eq(articles.status, "published"))
      .orderBy(desc(articles.publishedAt))
      .limit(120),
  ]);

  return NextResponse.json({ slots, candidates: candidateArticles });
}

export async function PUT(request: Request) {
  const { session, errorResponse } = await requireStaff("editor", "frontpage");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();
    const parsed = saveSlotsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid slot payload." }, { status: 400 });
    }

    const { edition, zone, items } = parsed.data;
    await db
      .delete(homepageSlots)
      .where(and(eq(homepageSlots.edition, edition), eq(homepageSlots.zone, zone)));

    if (items.length) {
      await db.insert(homepageSlots).values(
        items.map((item, position) => ({
          edition,
          zone,
          position,
          articleId: item.articleId,
          customHeadline: item.customHeadline || null,
          customSummary: item.customSummary || null,
          updatedBy: session.id,
          updatedAt: new Date(),
        }))
      );
    }

    await recordAudit({
      staffUserId: session.id,
      staffName: session.name,
      action: "frontpage.update",
      entityType: "homepage_slots",
      entityId: `${edition}:${zone}`,
      details: { count: items.length },
    });

    invalidateNewsroomCache([CACHE_TAGS.home], ["/"]);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to save homepage slots." }, { status: 500 });
  }
}
