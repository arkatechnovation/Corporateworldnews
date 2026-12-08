import { NextResponse } from "next/server";
import { inArray } from "drizzle-orm";
import { z } from "zod";
import { db, articles } from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { enforceArticleComplianceBeforePublish } from "@/lib/automation/compliance";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

const bulkSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1),
  action: z.enum(["publish", "draft", "archive", "premium_on", "premium_off", "delete"]),
});

export async function POST(request: Request) {
  const { session, errorResponse } = await requireStaff("editor", "articles");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();
    const parsed = bulkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid bulk selection." }, { status: 400 });
    }

    const { ids, action } = parsed.data;
    const now = new Date();

    if (action === "delete") {
      await db.delete(articles).where(inArray(articles.id, ids));
    } else if (action === "publish") {
      const rows = await db
        .select({
          id: articles.id,
          complianceStatus: articles.complianceStatus,
          verificationEvidence: articles.verificationEvidence,
          sourceId: articles.sourceId,
          contentOrigin: articles.contentOrigin,
          publishingMode: articles.publishingMode,
          attributionText: articles.attributionText,
          canonicalSourceUrl: articles.canonicalSourceUrl,
        })
        .from(articles)
        .where(inArray(articles.id, ids));
      for (const row of rows) {
        const compliance = await enforceArticleComplianceBeforePublish(row);
        if (!compliance.ok) {
          return NextResponse.json(
            { error: `Article #${row.id} blocked by compliance gate: ${compliance.reason}` },
            { status: 403 }
          );
        }
      }
      await db
        .update(articles)
        .set({ status: "published", publishedAt: now, updatedAt: now, updatedBy: session.id })
        .where(inArray(articles.id, ids));
    } else if (action === "draft") {
      await db
        .update(articles)
        .set({ status: "draft", updatedAt: now, updatedBy: session.id })
        .where(inArray(articles.id, ids));
    } else if (action === "archive") {
      await db
        .update(articles)
        .set({ status: "archived", updatedAt: now, updatedBy: session.id })
        .where(inArray(articles.id, ids));
    } else if (action === "premium_on" || action === "premium_off") {
      await db
        .update(articles)
        .set({ isPremium: action === "premium_on", updatedAt: now, updatedBy: session.id })
        .where(inArray(articles.id, ids));
    }

    await recordAudit({
      staffUserId: session.id,
      staffName: session.name,
      action: `article.bulk.${action}`,
      entityType: "article",
      details: { ids },
    });

    invalidateNewsroomCache(
      [CACHE_TAGS.articles, CACHE_TAGS.home],
      ["/", "/latest", "/trending", "/premium"]
    );

    return NextResponse.json({ ok: true, count: ids.length });
  } catch {
    return NextResponse.json({ error: "Bulk update failed." }, { status: 500 });
  }
}
