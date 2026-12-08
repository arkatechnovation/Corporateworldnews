import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  articles,
  articleTags,
  articleRevisions,
  articleLocks,
  slugRedirects,
} from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { canPublishContent } from "@/lib/auth";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";
import { ensureValidDoc, estimateReadTime, extractPlainText } from "@/lib/tiptap";
import { enforceArticleComplianceBeforePublish } from "@/lib/automation/compliance";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  title: z.string().trim().min(3).max(280).optional(),
  slug: z.string().trim().optional(),
  summary: z.string().trim().min(5).max(800).optional(),
  kicker: z.string().trim().max(120).optional().nullable(),
  format: z.enum(["news", "analysis", "explainer", "interview", "opinion", "brief"]).optional(),
  categoryId: z.number().int().positive().optional(),
  topic: z.string().trim().min(1).max(100).optional(),
  authorId: z.number().int().positive().optional(),
  imageUrl: z.string().trim().min(1).optional(),
  imageAlt: z.string().trim().optional(),
  imageCaption: z.string().trim().optional().nullable(),
  imageCredit: z.string().trim().optional().nullable(),
  contentBlocks: z.any().optional(),
  keyTakeaways: z.array(z.string().trim()).optional(),
  status: z.enum(["draft", "in_review", "scheduled", "published", "archived"]).optional(),
  edition: z.enum(["india", "global", "both"]).optional(),
  isPremium: z.boolean().optional(),
  isBreaking: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  correctionNote: z.string().trim().optional().nullable(),
  seoTitle: z.string().trim().max(200).optional().nullable(),
  seoDescription: z.string().trim().max(500).optional().nullable(),
  scheduledFor: z.string().optional().nullable(),
  tagIds: z.array(z.number().int().positive()).optional(),
  bumpTimestamp: z.boolean().optional(),
  changeSummary: z.string().trim().max(240).optional(),
  isAutosave: z.boolean().optional(),
  restoreRevisionId: z.number().int().positive().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireStaff("reporter", "articles");
  if (errorResponse || !session) return errorResponse!;

  const id = Number((await context.params).id);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "Invalid article ID." }, { status: 400 });
  }

  const [article] = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
  if (!article) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  const [tagsList, revisions, existingLock] = await Promise.all([
    db.select({ tagId: articleTags.tagId }).from(articleTags).where(eq(articleTags.articleId, id)),
    db
      .select()
      .from(articleRevisions)
      .where(eq(articleRevisions.articleId, id))
      .orderBy(desc(articleRevisions.createdAt))
      .limit(20),
    db.select().from(articleLocks).where(eq(articleLocks.articleId, id)).limit(1),
  ]);

  const now = new Date();
  const lockExpires = new Date(now.getTime() + 10 * 60 * 1000);
  const currentLock = existingLock[0];
  const activeOtherLock =
    currentLock && currentLock.staffUserId !== session.id && currentLock.expiresAt > now
      ? currentLock
      : null;

  if (!activeOtherLock) {
    await db
      .insert(articleLocks)
      .values({
        articleId: id,
        staffUserId: session.id,
        staffName: session.name,
        lockedAt: now,
        expiresAt: lockExpires,
      })
      .onConflictDoUpdate({
        target: articleLocks.articleId,
        set: { staffUserId: session.id, staffName: session.name, lockedAt: now, expiresAt: lockExpires },
      });
  }

  return NextResponse.json({
    article,
    tagIds: tagsList.map((t) => t.tagId),
    revisions,
    activeLock: activeOtherLock,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireStaff("reporter", "articles");
  if (errorResponse || !session) return errorResponse!;

  const id = Number((await context.params).id);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "Invalid article ID." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid payload." }, { status: 400 });
    }

    const [current] = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
    if (!current) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    const d = parsed.data;

    if (["published", "scheduled"].includes(d.status ?? current.status)) {
      const compliance = await enforceArticleComplianceBeforePublish({
        id: current.id,
        complianceStatus: current.complianceStatus,
        verificationEvidence: current.verificationEvidence,
        sourceId: current.sourceId,
        contentOrigin: current.contentOrigin,
        publishingMode: current.publishingMode,
        attributionText: current.attributionText,
        canonicalSourceUrl: current.canonicalSourceUrl,
      });
      if (!compliance.ok) {
        return NextResponse.json({ error: `Compliance gate blocked publication: ${compliance.reason}` }, { status: 403 });
      }
    }

    if (current.sourceId && (d.restoreRevisionId || d.contentBlocks || d.imageUrl || d.title || d.summary)) {
      return NextResponse.json({ error: "Changing verified source material requires a new rights check." }, { status: 409 });
    }

    if (d.restoreRevisionId) {
      const [rev] = await db
        .select()
        .from(articleRevisions)
        .where(eq(articleRevisions.id, d.restoreRevisionId))
        .limit(1);
      if (!rev || rev.articleId !== id) {
        return NextResponse.json({ error: "Revision not found." }, { status: 404 });
      }
      const plainText = extractPlainText(rev.contentBlocks);
      const [restored] = await db
        .update(articles)
        .set({
          title: rev.title,
          summary: rev.summary,
          contentBlocks: rev.contentBlocks,
          plainText,
          readTime: estimateReadTime(plainText || rev.summary),
          updatedBy: session.id,
          updatedAt: new Date(),
        })
        .where(eq(articles.id, id))
        .returning();

      invalidateNewsroomCache(
        [CACHE_TAGS.articles, CACHE_TAGS.home, CACHE_TAGS.article(restored.slug)],
        ["/", `/article/${restored.slug}`]
      );
      return NextResponse.json({ article: restored });
    }

    if ((d.status === "published" || d.status === "scheduled" || d.status === "archived") && !canPublishContent(session.role)) {
      return NextResponse.json({ error: "Only Editors or Admins can publish or archive stories." }, { status: 403 });
    }
    const nextSlug = d.slug ? slugify(d.slug) || current.slug : current.slug;
    if (nextSlug !== current.slug && current.status === "published") {
      await db
        .insert(slugRedirects)
        .values({ oldSlug: current.slug, newSlug: nextSlug, articleId: id })
        .onConflictDoUpdate({
          target: slugRedirects.oldSlug,
          set: { newSlug: nextSlug, articleId: id },
        });
    }

    const nextDoc = d.contentBlocks !== undefined ? ensureValidDoc(d.contentBlocks) : current.contentBlocks;
    const nextSummary = d.summary ?? current.summary;
    const plainText = extractPlainText(nextDoc);
    const nextReadTime = estimateReadTime(plainText || nextSummary);
    const now = new Date();
    const nextStatus = d.status ?? current.status;

    let nextPublishedAt = current.publishedAt;
    if (nextStatus === "published" && (!current.publishedAt || d.bumpTimestamp)) {
      nextPublishedAt = now;
    }

    const [updated] = await db
      .update(articles)
      .set({
        slug: nextSlug,
        title: d.title ?? current.title,
        summary: nextSummary,
        kicker: d.kicker !== undefined ? d.kicker : current.kicker,
        format: d.format ?? current.format,
        categoryId: d.categoryId ?? current.categoryId,
        topic: d.topic ?? current.topic,
        authorId: d.authorId ?? current.authorId,
        imageUrl: d.imageUrl ?? current.imageUrl,
        imageAlt: d.imageAlt ?? current.imageAlt,
        imageCaption: d.imageCaption !== undefined ? d.imageCaption : current.imageCaption,
        imageCredit: d.imageCredit !== undefined ? d.imageCredit : current.imageCredit,
        contentBlocks: nextDoc,
        keyTakeaways: d.keyTakeaways ?? current.keyTakeaways,
        plainText,
        readTime: nextReadTime,
        status: nextStatus,
        edition: d.edition ?? current.edition,
        isPremium: d.isPremium ?? current.isPremium,
        isBreaking: d.isBreaking ?? current.isBreaking,
        isFeatured: d.isFeatured ?? current.isFeatured,
        correctionNote: d.correctionNote !== undefined ? d.correctionNote : current.correctionNote,
        seoTitle: d.seoTitle !== undefined ? d.seoTitle : current.seoTitle,
        seoDescription: d.seoDescription !== undefined ? d.seoDescription : current.seoDescription,
        publishedAt: nextPublishedAt,
        scheduledFor: d.scheduledFor !== undefined ? (d.scheduledFor ? new Date(d.scheduledFor) : null) : current.scheduledFor,
        updatedBy: session.id,
        updatedAt: now,
      })
      .where(eq(articles.id, id))
      .returning();

    if (d.tagIds !== undefined) {
      await db.delete(articleTags).where(eq(articleTags.articleId, id));
      if (d.tagIds.length) {
        await db.insert(articleTags).values(d.tagIds.map((tagId) => ({ articleId: id, tagId }))).onConflictDoNothing();
      }
    }

    if (!d.isAutosave) {
      await db.insert(articleRevisions).values({
        articleId: id,
        editorId: session.id,
        editorName: session.name,
        title: updated.title,
        summary: updated.summary,
        contentBlocks: updated.contentBlocks,
        changeSummary: d.changeSummary || `Saved (${updated.status})`,
      });

      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: `article.update.${updated.status}`,
        entityType: "article",
        entityId: id,
        details: { slug: updated.slug, title: updated.title },
      });
    }

    invalidateNewsroomCache(
      [
        CACHE_TAGS.articles,
        CACHE_TAGS.home,
        CACHE_TAGS.breaking,
        CACHE_TAGS.article(current.slug),
        CACHE_TAGS.article(updated.slug),
      ],
      ["/", "/latest", "/trending", "/premium", `/article/${current.slug}`, `/article/${updated.slug}`]
    );

    return NextResponse.json({ article: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update article." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireStaff("editor", "articles");
  if (errorResponse || !session) return errorResponse!;

  const id = Number((await context.params).id);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
  }

  const [deleted] = await db.delete(articles).where(eq(articles.id, id)).returning();
  if (!deleted) return NextResponse.json({ error: "Not found." }, { status: 404 });

  await recordAudit({
    staffUserId: session.id,
    staffName: session.name,
    action: "article.delete",
    entityType: "article",
    entityId: id,
    details: { slug: deleted.slug, title: deleted.title },
  });

  invalidateNewsroomCache(
    [CACHE_TAGS.articles, CACHE_TAGS.home, CACHE_TAGS.article(deleted.slug)],
    ["/", "/latest", `/article/${deleted.slug}`]
  );

  return NextResponse.json({ ok: true });
}
