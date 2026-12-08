import { NextResponse } from "next/server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  articles,
  authors,
  categories,
  articleTags,
  articleRevisions,
} from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { canPublishContent } from "@/lib/auth";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";
import { ensureValidDoc, estimateReadTime, extractPlainText } from "@/lib/tiptap";
import { enforceArticleComplianceBeforePublish } from "@/lib/automation/compliance";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

const createArticleSchema = z.object({
  title: z.string().trim().min(3).max(280),
  slug: z.string().trim().optional(),
  summary: z.string().trim().min(5).max(800),
  kicker: z.string().trim().max(120).optional().nullable(),
  format: z.enum(["news", "analysis", "explainer", "interview", "opinion", "brief"]).default("news"),
  categoryId: z.number().int().positive(),
  topic: z.string().trim().min(1).max(100),
  authorId: z.number().int().positive(),
  imageUrl: z.string().trim().min(1),
  imageAlt: z.string().trim().default("Editorial image"),
  imageCaption: z.string().trim().optional().nullable(),
  imageCredit: z.string().trim().optional().nullable(),
  contentBlocks: z.any().optional(),
  keyTakeaways: z.array(z.string().trim().min(1)).optional(),
  status: z.enum(["draft", "in_review", "scheduled", "published", "archived"]).default("draft"),
  edition: z.enum(["india", "global", "both"]).default("both"),
  isPremium: z.boolean().default(false),
  isBreaking: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  scheduledFor: z.string().optional().nullable(),
  tagIds: z.array(z.number().int().positive()).optional(),
  sourceId: z.number().int().positive().optional().nullable(),
  contentOrigin: z.string().trim().max(40).optional().nullable(),
  publishingMode: z.string().trim().max(40).optional().nullable(),
  attributionText: z.string().trim().max(500).optional().nullable(),
  canonicalSourceUrl: z.string().trim().optional().nullable(),
});

export async function GET(request: Request) {
  const { errorResponse } = await requireStaff("reporter", "articles");
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const category = searchParams.get("category");
  const q = searchParams.get("q")?.trim();
  const pagination = z.object({
    limit: z.coerce.number().int().min(1).max(200).default(50),
    page: z.coerce.number().int().min(1).max(10000).default(1),
  }).safeParse(Object.fromEntries(
    ["limit", "page"].flatMap((key) => searchParams.has(key) ? [[key, searchParams.get(key)]] : [])
  ));
  if (!pagination.success) return NextResponse.json({ error: "Invalid page or page size." }, { status: 400 });
  const { limit, page } = pagination.data;

  const conditions = [];
  if (status && status !== "all") conditions.push(eq(articles.status, status));
  if (category && category !== "all") {
    const [cat] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, category))
      .limit(1);
    if (!cat) return NextResponse.json({ articles: [], page, hasMore: false });
    conditions.push(eq(articles.categoryId, cat.id));
  }
  if (q) {
    conditions.push(or(ilike(articles.title, `%${q}%`), ilike(articles.slug, `%${q}%`), ilike(articles.topic, `%${q}%`))!);
  }

  const rows = await db
    .select({
      id: articles.id,
      slug: articles.slug,
      title: articles.title,
      status: articles.status,
      isPremium: articles.isPremium,
      isBreaking: articles.isBreaking,
      updatedAt: articles.updatedAt,
      categoryName: categories.shortName,
      categorySlug: categories.slug,
      authorName: authors.name,
    })
    .from(articles)
    .innerJoin(categories, eq(articles.categoryId, categories.id))
    .innerJoin(authors, eq(articles.authorId, authors.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(articles.updatedAt), desc(articles.id))
    .limit(limit + 1)
    .offset((page - 1) * limit);

  return NextResponse.json({
    articles: rows.slice(0, limit),
    page,
    hasMore: rows.length > limit,
  });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireStaff("reporter", "articles");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();
    const parsed = createArticleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid article data." }, { status: 400 });
    }

    const d = parsed.data;
    if ((d.status === "published" || d.status === "scheduled") && !canPublishContent(session.role)) {
      return NextResponse.json({ error: "Only Editors or Admins can publish directly." }, { status: 403 });
    }
    if (d.status === "published" || d.status === "scheduled") {
      const compliance = await enforceArticleComplianceBeforePublish({
        sourceId: d.sourceId,
        contentOrigin: d.contentOrigin,
        publishingMode: d.publishingMode,
        attributionText: d.attributionText,
        canonicalSourceUrl: d.canonicalSourceUrl,
      });
      if (!compliance.ok) {
        return NextResponse.json({ error: `Compliance gate blocked publication: ${compliance.reason}` }, { status: 403 });
      }
    }

    const baseSlug = slugify(d.slug || d.title) || `story-${Date.now()}`;
    const existing = await db
      .select({ id: articles.id })
      .from(articles)
      .where(eq(articles.slug, baseSlug))
      .limit(1);
    const finalSlug = existing.length ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const doc = ensureValidDoc(d.contentBlocks);
    const plainText = extractPlainText(doc);
    const readTime = estimateReadTime(plainText || d.summary);
    const now = new Date();
    const publishedAt = d.status === "published" ? now : null;
    const scheduledFor = d.scheduledFor ? new Date(d.scheduledFor) : null;

    const [created] = await db
      .insert(articles)
      .values({
        sourceId: d.sourceId,
        contentOrigin: d.contentOrigin ?? "editorial",
        attributionText: d.attributionText,
        canonicalSourceUrl: d.canonicalSourceUrl,
        publishingMode: d.publishingMode ?? undefined,
        slug: finalSlug,
        title: d.title,
        summary: d.summary,
        kicker: d.kicker ?? d.topic.toUpperCase(),
        format: d.format,
        categoryId: d.categoryId,
        topic: d.topic,
        authorId: d.authorId,
        imageUrl: d.imageUrl,
        imageAlt: d.imageAlt || d.title,
        imageCaption: d.imageCaption ?? null,
        imageCredit: d.imageCredit ?? null,
        contentBlocks: doc,
        keyTakeaways: d.keyTakeaways ?? [],
        plainText,
        readTime,
        status: d.status,
        edition: d.edition,
        isPremium: d.isPremium,
        isBreaking: d.isBreaking,
        isFeatured: d.isFeatured,
        publishedAt,
        scheduledFor,
        seoTitle: d.title,
        seoDescription: d.summary,
        updatedBy: session.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (d.tagIds?.length) {
      await db.insert(articleTags).values(d.tagIds.map((tagId) => ({ articleId: created.id, tagId }))).onConflictDoNothing();
    }

    await db.insert(articleRevisions).values({
      articleId: created.id,
      editorId: session.id,
      editorName: session.name,
      title: created.title,
      summary: created.summary,
      contentBlocks: created.contentBlocks,
      changeSummary: `Created (${created.status})`,
    });

    await recordAudit({
      staffUserId: session.id,
      staffName: session.name,
      action: `article.create.${created.status}`,
      entityType: "article",
      entityId: created.id,
      details: { slug: created.slug, title: created.title },
    });

    if (created.status === "published") {
      invalidateNewsroomCache(
        [CACHE_TAGS.articles, CACHE_TAGS.home, CACHE_TAGS.article(created.slug)],
        ["/", `/article/${created.slug}`, "/latest"]
      );
    }

    return NextResponse.json({ article: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create article." },
      { status: 500 }
    );
  }
}
