import { and, eq, gte, sql } from "drizzle-orm";
import {
  db,
  articles,
  articleRevisions,
  articleTags,
  authors,
  adminAuditLogs,
  automationSettings,
  newsSources,
} from "@/db";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";
import { estimateReadTime, extractPlainText, headingNode, paragraphNode } from "@/lib/tiptap";
import type { ArticleContentDoc, TiptapNode } from "@/lib/types";
import { categorizeAndTagArticle } from "./categorizer";
import { evaluateSourceCompliance, type SourcePolicyRecord } from "./compliance";
import { getAutomationConfig } from "./config";
import { computeContentHash, normalizeHeadlineForHash, sha256 } from "./dedup";
import { selectCopyrightSafeImage } from "./images";
import { evaluateArticleQuality } from "./quality";
import { generateSeoMetadata, generateUniqueSlug } from "./seo";
import type { ContentOrigin, FetchedContent, PublishingMode } from "./types";

export function buildAutomatedTipTapDoc(content: FetchedContent, attribution: string | null): ArticleContentDoc {
  const nodes: TiptapNode[] = [];
  if (content.subheadline) {
    nodes.push(headingNode(content.subheadline, 2));
  }
  for (const p of content.paragraphs) {
    if (p.trim()) nodes.push(paragraphNode(p.trim()));
  }
  if (content.lists?.length) {
    for (const listItems of content.lists.slice(0, 3)) {
      nodes.push({
        type: "bulletList",
        content: listItems.slice(0, 12).map((li) => ({
          type: "listItem",
          content: [paragraphNode(li)],
        })),
      });
    }
  }
  if (content.tables?.length) {
    for (const tbl of content.tables.slice(0, 2)) {
      const tableRows: TiptapNode[] = [];
      if (tbl.headers.length) {
        tableRows.push({
          type: "tableRow",
          content: tbl.headers.map((h) => ({
            type: "tableHeader",
            content: [paragraphNode(h)],
          })),
        });
      }
      for (const r of tbl.rows.slice(0, 15)) {
        tableRows.push({
          type: "tableRow",
          content: r.map((cell) => ({
            type: "tableCell",
            content: [paragraphNode(cell)],
          })),
        });
      }
      if (tableRows.length) {
        nodes.push({ type: "table", content: tableRows });
      }
    }
  }
  if (attribution) {
    nodes.push(paragraphNode(attribution));
  }
  return { type: "doc", content: nodes.length ? nodes : [paragraphNode("")] };
}

export async function getAutomationSetting<T>(key: string, fallback: T): Promise<T> {
  const [row] = await db
    .select({ value: automationSettings.value })
    .from(automationSettings)
    .where(eq(automationSettings.key, key))
    .limit(1);
  return row ? (row.value as T) : fallback;
}

export async function checkHourlyPublishQuota(): Promise<{ allowed: boolean; publishedLastHour: number; limit: number }> {
  const cfg = getAutomationConfig();
  const limit = await getAutomationSetting<number>("max_publish_per_hour", cfg.NEWS_MAX_PUBLISH_PER_HOUR);
  const oneHourAgo = new Date(Date.now() - 3600 * 1000);
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(articles)
    .where(
      and(
        eq(articles.status, "published"),
        eq(articles.automationStatus, "auto_published"),
        gte(articles.publishedAt, oneHourAgo)
      )
    );
  const publishedLastHour = row?.count ?? 0;
  return { allowed: publishedLastHour < limit, publishedLastHour, limit };
}

function resolveContentOrigin(source: SourcePolicyRecord, mode: PublishingMode): ContentOrigin {
  if (source.sourceType === "pib_rss") return "government_release";
  if (mode === "DATA_DRIVEN_ARTICLE") return "data_report";
  if (mode === "ORIGINAL_REPORTING") return "original_report";
  return "automated_desk";
}

export async function publishAutomatedArticle(params: {
  source: SourcePolicyRecord;
  canonicalUrl: string;
  externalId: string;
  content: FetchedContent;
  categoryHint?: string | null;
  eventClusterId?: number | null;
  existingArticleIdForUpdate?: number | null;
}): Promise<{
  outcome: "published" | "quarantined" | "blocked" | "rate_limited";
  articleId?: number;
  slug?: string;
  reasons: string[];
}> {
  const cfg = getAutomationConfig();
  const globalAutoPublish = await getAutomationSetting<boolean>("global_auto_publish_enabled", cfg.NEWS_AUTO_PUBLISH_ENABLED);
  const emergencyPause = await getAutomationSetting<boolean>("emergency_pause", false);

  if (!cfg.NEWS_AUTOMATION_ENABLED || emergencyPause) {
    return { outcome: "blocked", reasons: ["Emergency pause is active."] };
  }

  const requestedMode = params.source.publishingMode as PublishingMode;
  const compliance = evaluateSourceCompliance(params.source, requestedMode, {
    hasVerifiedImageRights: true,
    hasThirdPartyContent: false,
  });

  if (!compliance.allowed) {
    return {
      outcome: compliance.requiresQuarantine ? "quarantined" : "blocked",
      reasons: compliance.reasons,
    };
  }

  const evidenceUrl = new URL(params.canonicalUrl);
  if (params.source.sourceType === "worldbank_api") evidenceUrl.searchParams.delete("date");
  if (!params.content.rightsEvidence || evidenceUrl.href !== params.content.rightsEvidence ||
      !["pib_rss", "worldbank_api"].includes(params.source.sourceType)) {
    return { outcome: "quarantined", reasons: ["Item-specific reuse evidence is missing."] };
  }

  const contentOrigin = resolveContentOrigin(params.source, compliance.effectiveMode);
  const doc = buildAutomatedTipTapDoc(params.content, compliance.requiredAttribution);
  const plainText = extractPlainText(doc);
  const summary = (params.content.paragraphs[0] || params.content.headline).slice(0, 320);

  const catResult = await categorizeAndTagArticle({
    title: params.content.headline,
    summary,
    plainText,
    categoryHint: params.categoryHint,
    defaultCategoryId: params.source.defaultCategoryId,
  });

  const imageRes = await selectCopyrightSafeImage({
    title: params.content.headline,
    categorySlug: catResult.categorySlug,
    sourceName: params.source.name,
    candidateImageUrl: params.content.imageUrl,
  });

  const slug = await generateUniqueSlug(params.content.headline, params.externalId);
  const quality = evaluateArticleQuality({
    title: params.content.headline,
    summary,
    contentBlocks: doc,
    publishingMode: compliance.effectiveMode,
    attributionText: compliance.requiredAttribution,
    imageUrl: imageRes.imageUrl,
    hasVerifiedImageRights: imageRes.rightsMetadata.commercialUseStatus === "ALLOWED",
    slug,
    publishedAt: params.content.publishedAt,
  });

  if (!quality.passed) {
    return {
      outcome: "quarantined",
      reasons: quality.failures,
    };
  }

  const shouldAutoPublish = (params.source.sourceType !== "pib_rss" || cfg.PIB_AUTO_PUBLISH) && cfg.NEWS_AUTO_PUBLISH_ENABLED && globalAutoPublish && params.source.autoPublishEnabled;
  if (shouldAutoPublish) {
    const quota = await checkHourlyPublishQuota();
    if (!quota.allowed) {
      return {
        outcome: "rate_limited",
        reasons: [`Hourly auto-publish quota reached (${quota.publishedLastHour}/${quota.limit}).`],
      };
    }
  }

  const seo = generateSeoMetadata({
    title: params.content.headline,
    summary,
    slug,
    categoryName: catResult.categoryName,
    sourceName: params.source.name,
    imageUrl: imageRes.imageUrl,
  });

  const [deskAuthor] = await db.select().from(authors).limit(1);
  if (!deskAuthor) {
    return { outcome: "blocked", reasons: ["No author record found in database."] };
  }

  const now = new Date();
  const contentHash = computeContentHash(params.content.headline, params.content.paragraphs);
  const headlineHash = sha256(normalizeHeadlineForHash(params.content.headline));
  const finalStatus = shouldAutoPublish ? "published" : "draft";
  const readTime = estimateReadTime(plainText || summary);

  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(78194032)`);
    const switches = await tx.select().from(automationSettings).for("share");
    const settings = new Map(switches.map(row => [row.key, row.value]));
    if (settings.get("emergency_pause") === true || settings.get("global_automation_enabled") === false ||
        (shouldAutoPublish && settings.get("global_auto_publish_enabled") === false)) throw new Error("Automation paused.");
    if (shouldAutoPublish) {
      const [count] = await tx.select({ total: sql<number>`count(*)::int` }).from(articles).where(and(
        eq(articles.automationStatus, "auto_published"), gte(articles.publishedAt, new Date(Date.now() - 3600000))));
      if (count.total >= Number(settings.get("max_publish_per_hour") ?? cfg.NEWS_MAX_PUBLISH_PER_HOUR)) throw new Error("Hourly publication limit reached.");
    }
    const [current] = await tx.select().from(newsSources).where(eq(newsSources.id, params.source.id)).for("share");
    if (!current?.isEnabled || !current.autoImportEnabled || (shouldAutoPublish && !current.autoPublishEnabled) ||
        !evaluateSourceCompliance(current, requestedMode).allowed) throw new Error("Source permission is inactive.");
    if (params.existingArticleIdForUpdate) {
      const [existing] = await tx
        .select()
        .from(articles)
        .where(eq(articles.id, params.existingArticleIdForUpdate))
        .limit(1);
      if (existing) {
        const nextHistory = [
          ...(Array.isArray(existing.correctionHistory) ? existing.correctionHistory : []),
          { at: now.toISOString(), summary: "Updated from authoritative source release.", contentHash },
        ];
        const [updated] = await tx
          .update(articles)
          .set({
            title: params.content.headline,
            summary,
            contentBlocks: doc,
            plainText,
            readTime,
            contentHash,
            headlineHash,
            correctionHistory: nextHistory,
            correctionNote: `Updated from ${params.source.name} on ${now.toISOString().slice(0, 10)}.`,
            updatedAt: now,
          })
          .where(eq(articles.id, existing.id))
          .returning({ id: articles.id, slug: articles.slug });
        return updated;
      }
    }

    const [created] = await tx
      .insert(articles)
      .values({
        slug,
        title: params.content.headline,
        summary,
        kicker: params.source.slug === "pib-india" ? "OFFICIAL RELEASE" : catResult.topic.toUpperCase(),
        format: compliance.effectiveMode === "DATA_DRIVEN_ARTICLE" ? "analysis" : "news",
        categoryId: catResult.categoryId,
        topic: catResult.topic,
        authorId: deskAuthor.id,
        mediaId: imageRes.mediaId,
        imageUrl: imageRes.imageUrl,
        imageAlt: imageRes.imageAlt,
        imageCaption: imageRes.imageCaption,
        imageCredit: imageRes.imageCredit,
        contentBlocks: doc,
        keyTakeaways: params.content.paragraphs.slice(0, 2).map((p) => p.slice(0, 180)),
        plainText,
        readTime,
        status: finalStatus,
        edition: "both",
        publishedAt: finalStatus === "published" ? now : null,
        seoTitle: seo.seoTitle,
        seoDescription: seo.seoDescription,
        seoCanonicalUrl: seo.seoCanonicalUrl,
        ogTitle: seo.ogTitle,
        ogDescription: seo.ogDescription,
        ogImageUrl: seo.ogImageUrl,
        sourceId: params.source.id,
        canonicalSourceUrl: compliance.allowSourceLink ? params.canonicalUrl : null,
        sourceArticleId: params.externalId,
        sourceName: params.source.name,
        originalPublishedAt: params.content.publishedAt,
        discoveredAt: now,
        importedAt: now,
        contentHash,
        headlineHash,
        language: "en",
        contentOrigin,
        publishingMode: compliance.effectiveMode,
        attributionText: compliance.requiredAttribution,
        licenseMetadata: {
          licenseName: params.source.licenseType,
          licenseUrl: params.source.sourceType === "worldbank_api" ? "https://creativecommons.org/licenses/by/4.0/" : params.source.copyrightPolicyUrl,
          issuingDepartment: params.content.issuingDepartment ?? params.source.name,
        },
        complianceStatus: "verified",
        qualityStatus: "verified",
        verificationEvidence: {
          complianceCheckedAt: compliance.checkedAt,
          rightsEvidence: params.content.rightsEvidence,
          qualityScore: quality.score,
          wordCount: quality.wordCount,
        },
        imageRightsMetadata: imageRes.rightsMetadata,
        automationStatus: finalStatus === "published" ? "auto_published" : "auto_draft",
        eventClusterId: params.eventClusterId ?? null,
      })
      .returning({ id: articles.id, slug: articles.slug });

    if (catResult.tagIds.length) {
      await tx
        .insert(articleTags)
        .values(catResult.tagIds.map((tagId) => ({ articleId: created.id, tagId })))
        .onConflictDoNothing();
    }

    await tx.insert(articleRevisions).values({
      articleId: created.id,
      editorId: null,
      editorName: "Autonomous News Engine",
      title: params.content.headline,
      summary,
      contentBlocks: doc,
      changeSummary: `Automated ${compliance.effectiveMode} from ${params.source.name}`,
    });

    await tx.insert(adminAuditLogs).values({
      staffUserId: null,
      staffName: "Autonomous News Engine",
      action: finalStatus === "published" ? "article.auto_published" : "article.auto_drafted",
      entityType: "article",
      entityId: String(created.id),
      details: {
        slug: created.slug,
        source: params.source.slug,
        mode: compliance.effectiveMode,
        qualityScore: quality.score,
      },
    });

    return created;
  });

  invalidateNewsroomCache(
    [
      CACHE_TAGS.articles,
      CACHE_TAGS.home,
      CACHE_TAGS.article(result.slug),
      CACHE_TAGS.category(catResult.categorySlug),
    ],
    ["/", "/latest", `/${catResult.categorySlug}`, `/article/${result.slug}`, "/sitemap.xml", "/news-sitemap.xml", "/rss.xml"]
  );

  return {
    outcome: shouldAutoPublish ? "published" : "quarantined",
    articleId: result.id,
    slug: result.slug,
    reasons: [],
  };
}
