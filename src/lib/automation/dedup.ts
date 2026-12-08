import crypto from "node:crypto";
import { eq, or } from "drizzle-orm";
import { db, articles, discoveredItems } from "@/db";

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid",
  "ref",
  "source",
]);

export function canonicalizeUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl.trim());
    url.hash = "";
    const kept = new URLSearchParams();
    for (const [k, v] of Array.from(url.searchParams.entries()).sort(([a], [b]) => a.localeCompare(b))) {
      if (!TRACKING_PARAMS.has(k.toLowerCase())) {
        kept.append(k, v);
      }
    }
    url.search = kept.toString();
    // Normalize trailing slash on non-root paths
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.slice(0, -1);
    }
    return url.toString();
  } catch {
    return rawUrl.trim();
  }
}

export function sha256(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

export function normalizeHeadlineForHash(headline: string): string {
  return headline
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function computeContentHash(headline: string, paragraphs: string[]): string {
  const normalized = [normalizeHeadlineForHash(headline), ...paragraphs.map((p) => p.replace(/\s+/g, " ").trim())].join("\n");
  return sha256(normalized);
}

export async function checkDuplicateCandidate(params: {
  canonicalUrl: string;
  headline: string;
  externalId?: string;
  contentHash?: string;
  excludeDiscoveredId?: number;
}): Promise<{
  isDuplicate: boolean;
  isUpdate: boolean;
  existingArticleId?: number;
  reason?: string;
}> {
  const urlHash = sha256(params.canonicalUrl);
  const headlineHash = sha256(normalizeHeadlineForHash(params.headline));

  const existingArticle = await db
    .select({
      id: articles.id,
      contentHash: articles.contentHash,
      headlineHash: articles.headlineHash,
      canonicalSourceUrl: articles.canonicalSourceUrl,
    })
    .from(articles)
    .where(
      or(
        eq(articles.canonicalSourceUrl, params.canonicalUrl),
        eq(articles.headlineHash, headlineHash),
        ...(params.externalId ? [eq(articles.sourceArticleId, params.externalId)] : []),
        ...(params.contentHash ? [eq(articles.contentHash, params.contentHash)] : [])
      )
    )
    .limit(1);

  if (existingArticle.length > 0) {
    const art = existingArticle[0];
    if (
      art.canonicalSourceUrl === params.canonicalUrl &&
      params.contentHash &&
      art.contentHash &&
      art.contentHash !== params.contentHash
    ) {
      return {
        isDuplicate: false,
        isUpdate: true,
        existingArticleId: art.id,
        reason: "Source article content updated (contentHash changed).",
      };
    }
    return {
      isDuplicate: true,
      isUpdate: false,
      existingArticleId: art.id,
      reason: "Matched existing published/draft article by URL, headline hash, or content hash.",
    };
  }

  const existingDiscovered = await db
    .select({ id: discoveredItems.id, stage: discoveredItems.stage, publishedArticleId: discoveredItems.publishedArticleId })
    .from(discoveredItems)
    .where(eq(discoveredItems.urlHash, urlHash))
    .limit(1);

  if (existingDiscovered.length > 0 && existingDiscovered[0].id !== params.excludeDiscoveredId) {
    const d = existingDiscovered[0];
    if (d.stage === "PUBLISHED" || d.stage === "DUPLICATE" || d.stage === "BLOCKED") {
      return {
        isDuplicate: true,
        isUpdate: false,
        existingArticleId: d.publishedArticleId ?? undefined,
        reason: `Already processed in discovered_items (stage=${d.stage}).`,
      };
    }
  }

  return { isDuplicate: false, isUpdate: false };
}
