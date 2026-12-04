import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db, epaperEditions, articles } from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireStaff("reporter", "epaper");
  if (errorResponse) return errorResponse;

  const [editions, published] = await Promise.all([
    db.select().from(epaperEditions).orderBy(desc(epaperEditions.editionDate)).limit(30),
    db
      .select({ id: articles.id, title: articles.title, slug: articles.slug, topic: articles.topic })
      .from(articles)
      .where(eq(articles.status, "published"))
      .orderBy(desc(articles.publishedAt))
      .limit(80),
  ]);

  return NextResponse.json({ editions, articles: published });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireStaff("editor", "epaper");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();
    const editionDate = String(body.editionDate || "").trim();
    const region = body.region === "global" ? "global" : "india";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(editionDate)) {
      return NextResponse.json({ error: "Valid YYYY-MM-DD edition date is required." }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(epaperEditions)
      .where(and(eq(epaperEditions.editionDate, editionDate), eq(epaperEditions.region, region)))
      .limit(1);

    const payload = {
      editionDate,
      region,
      volumeLabel: String(body.volumeLabel || `${region.toUpperCase()} EDITION`),
      status: body.status === "draft" ? "draft" : "published",
      leadArticleId: body.leadArticleId ? Number(body.leadArticleId) : null,
      featuredArticleIds: Array.isArray(body.featuredArticleIds)
        ? body.featuredArticleIds.map(Number).filter(Number.isFinite)
        : [],
      marketSummary: String(body.marketSummary || ""),
      editorsNote: String(body.editorsNote || ""),
      publishedAt: new Date(),
    };

    const [saved] = existing
      ? await db
          .update(epaperEditions)
          .set(payload)
          .where(eq(epaperEditions.id, existing.id))
          .returning()
      : await db.insert(epaperEditions).values(payload).returning();

    await recordAudit({
      staffUserId: session.id,
      staffName: session.name,
      action: "epaper.publish",
      entityType: "epaper_edition",
      entityId: `${editionDate}:${region}`,
    });

    invalidateNewsroomCache([CACHE_TAGS.epaper], ["/epaper"]);
    return NextResponse.json({ edition: saved });
  } catch {
    return NextResponse.json({ error: "Failed to save ePaper edition." }, { status: 500 });
  }
}
