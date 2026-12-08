import { desc, eq, ilike, or } from "drizzle-orm";
import { db, articles, newsSources, newsWireItems } from "@/db";
import type { ComplianceEvaluation, PermissionState, PublishingMode } from "./types";

export type SourcePolicyRecord = typeof newsSources.$inferSelect;

export function isPermissionActive(
  status: string,
  expiresAt: Date | null | undefined,
  now = new Date()
): PermissionState {
  if (expiresAt && new Date(expiresAt).getTime() <= now.getTime()) {
    return "EXPIRED";
  }
  if (status === "ALLOWED" || status === "CONDITIONAL" || status === "PROHIBITED" || status === "EXPIRED") {
    return status;
  }
  return "UNKNOWN";
}

export function evaluateSourceCompliance(
  source: Pick<
    SourcePolicyRecord,
    | "name"
    | "slug"
    | "permissionStatus"
    | "permissionExpiresAt"
    | "commercialUseStatus"
    | "fullContentStatus"
    | "modificationStatus"
    | "automatedAccessStatus"
    | "cachingStatus"
    | "thirdPartyContentStatus"
    | "attributionRequired"
    | "attributionTemplate"
    | "sourceLinkStatus"
    | "publishingMode"
    | "policyVerifiedAt"
    | "policyContentHash"
  >,
  requestedMode?: PublishingMode,
  options?: {
    hasVerifiedImageRights?: boolean;
    hasThirdPartyContent?: boolean;
    now?: Date;
  }
): ComplianceEvaluation {
  const now = options?.now ?? new Date();
  const mode = requestedMode ?? (source.publishingMode as PublishingMode) ?? "LINK_ONLY";
  const reasons: string[] = [];

  const perm = isPermissionActive(source.permissionStatus, source.permissionExpiresAt, now);

  if (perm === "EXPIRED") {
    reasons.push(`Source permission for ${source.name} has expired.`);
  } else if (perm === "PROHIBITED") {
    reasons.push(`Source ${source.name} is marked PROHIBITED.`);
  } else if (perm === "UNKNOWN") {
    reasons.push(`Source ${source.name} has UNKNOWN permission status (fail-closed).`);
  }

  if (!source.policyVerifiedAt || !source.policyContentHash ||
      now.getTime() - source.policyVerifiedAt.getTime() > 7 * 86400_000) {
    reasons.push("Current verified policy evidence is required.");
  }
  if (!["FULL_CONTENT", "FULL_CONTENT_UNMODIFIED", "DATA_DRIVEN_ARTICLE", "ORIGINAL_REPORTING"].includes(mode) ||
      mode !== source.publishingMode) reasons.push("Publication mode is outside the source grant.");
  if (source.automatedAccessStatus !== "ALLOWED" || source.commercialUseStatus !== "ALLOWED" ||
      source.cachingStatus !== "ALLOWED") reasons.push("Access, storage and commercial reuse must be authorized.");
  if (source.slug === "pib-india" && mode !== "FULL_CONTENT_UNMODIFIED") reasons.push("PIB requires accurate reproduction.");
  if (source.slug === "world-bank-wdi" && mode !== "DATA_DRIVEN_ARTICLE") reasons.push("Dataset permission is limited to statistical reports.");
  if (mode.startsWith("FULL_CONTENT") && source.fullContentStatus !== "ALLOWED")
    reasons.push("Full content reproduction requires explicit permission.");
  if (mode === "FULL_CONTENT" && source.modificationStatus !== "ALLOWED")
    reasons.push("Modification requires explicit permission.");

  if (options?.hasThirdPartyContent && source.thirdPartyContentStatus !== "ALLOWED") {
    reasons.push(`Third-party embedded content is excluded (${source.thirdPartyContentStatus}).`);
  }

  if (options?.hasVerifiedImageRights === false) {
    reasons.push("Image copyright rights are not verified.");
  }

  if (mode === "BLOCKED" || mode === "QUARANTINED") {
    reasons.push(`Publishing mode is explicitly ${mode}.`);
  }

  const canProceed = reasons.length === 0;

  const effectiveMode: PublishingMode = canProceed
    ? mode
    : perm === "PROHIBITED" || perm === "EXPIRED"
      ? "BLOCKED"
      : "QUARANTINED";

  const requiredAttribution = source.attributionRequired
    ? source.attributionTemplate || `Source: ${source.name}`
    : null;

  return {
    allowed: canProceed,
    requiresQuarantine: !canProceed && effectiveMode === "QUARANTINED",
    effectiveMode,
    reasons,
    requiredAttribution,
    allowSourceLink: source.sourceLinkStatus !== "PROHIBITED",
    allowModification: source.modificationStatus === "ALLOWED" || source.modificationStatus === "CONDITIONAL",
    checkedAt: now.toISOString(),
  };
}

export async function enforceArticleComplianceBeforePublish(input: {
  id?: number;
  complianceStatus?: string | null;
  verificationEvidence?: Record<string, unknown> | null;
  sourceId?: number | null;
  contentOrigin?: string | null;
  publishingMode?: string | null;
  attributionText?: string | null;
  canonicalSourceUrl?: string | null;
}): Promise<{ ok: boolean; reason?: string }> {
  if (input.complianceStatus === "quarantined" || input.complianceStatus === "blocked") return { ok: false, reason: "Article rights are restricted." };
  const origin = input.contentOrigin || "editorial";
  if (origin === "editorial" && !input.sourceId) {
    if (input.id) {
      const [imported] = await db.select({ id: newsWireItems.id }).from(newsWireItems)
        .where(eq(newsWireItems.importedArticleId, input.id)).limit(1);
      if (imported) return { ok: false, reason: "Historical wire import has no verified reuse grant." };
    }
    return { ok: true };
  }

  if (!input.sourceId) return { ok: false, reason: "Imported material requires a verified source." };
  if (input.sourceId) {
    const [source] = await db
      .select()
      .from(newsSources)
      .where(eq(newsSources.id, input.sourceId))
      .limit(1);

    if (!source) {
      return { ok: false, reason: "Referenced news source not found in policy registry." };
    }

    const evalRes = evaluateSourceCompliance(
      source,
      (input.publishingMode as PublishingMode) || (source.publishingMode as PublishingMode)
    );
    if (!evalRes.allowed) {
      return { ok: false, reason: evalRes.reasons.join(" ") || "Source compliance check failed." };
    }
    if (input.complianceStatus !== "verified" || !input.verificationEvidence?.rightsEvidence)
      return { ok: false, reason: "Verified item-specific rights are required." };
    if (source.attributionRequired && !input.attributionText?.trim()) {
      return { ok: false, reason: `Mandatory source attribution missing for ${source.name}.` };
    }
  }

  return { ok: true };
}

export async function auditExistingContent() {
  const flaggedArticles = await db
    .select({
      id: articles.id,
      slug: articles.slug,
      title: articles.title,
      status: articles.status,
      kicker: articles.kicker,
      imageCredit: articles.imageCredit,
      sourceName: articles.sourceName,
      canonicalSourceUrl: articles.canonicalSourceUrl,
      contentOrigin: articles.contentOrigin,
      complianceStatus: articles.complianceStatus,
      publishedAt: articles.publishedAt,
    })
    .from(articles)
    .where(
      or(
        ilike(articles.imageCredit, "%Mint%"),
        ilike(articles.imageCredit, "%The Hindu%"),
        ilike(articles.imageCredit, "%Economic Times%"),
        ilike(articles.imageCredit, "%BBC%"),
        ilike(articles.kicker, "%MINT%"),
        ilike(articles.kicker, "%THE HINDU%"),
        ilike(articles.kicker, "%ECONOMIC TIMES%"),
        eq(articles.complianceStatus, "quarantined")
      )
    )
    .orderBy(desc(articles.id))
    .limit(200);

  const wireImported = await db
    .select({
      id: newsWireItems.id,
      source: newsWireItems.source,
      title: newsWireItems.title,
      url: newsWireItems.url,
      importedArticleId: newsWireItems.importedArticleId,
      complianceStatus: newsWireItems.complianceStatus,
    })
    .from(newsWireItems)
    .orderBy(desc(newsWireItems.id))
    .limit(100);

  return {
    flaggedArticles,
    wireImportedCount: wireImported.filter((w) => w.importedArticleId !== null).length,
    totalWireItemsSampled: wireImported.length,
  };
}
