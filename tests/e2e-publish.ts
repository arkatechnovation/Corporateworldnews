import "dotenv/config";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { pool, db, articles, newsSources, adminAuditLogs } from "../src/db";
import { enforceArticleComplianceBeforePublish } from "../src/lib/automation/compliance";
import { publishAutomatedArticle } from "../src/lib/automation/publisher";

async function main() {
  const target = new URL(process.env.DATABASE_URL || "");
  assert.ok(["127.0.0.1", "localhost"].includes(target.hostname) && !target.search && /^postgres(?:ql)?:$/.test(target.protocol) && /_test$/.test(target.pathname) && process.env.NODE_ENV !== "production", "A local disposable _test database is required.");
  console.log("Running End-to-End Autonomous Publishing Acceptance Test...");

  // 1. Positive E2E: Eligible PIB source auto-publishes without manual approval
  const uniqueId = `e2e-pib-${Date.now()}`;
  const [pib] = await db.insert(newsSources).values({
    slug: uniqueId, name: "Press Information Bureau fixture", website: "https://pib.gov.in/",
    sourceType: "pib_rss", publishingMode: "FULL_CONTENT_UNMODIFIED", commercialUseStatus: "ALLOWED",
    automatedAccessStatus: "ALLOWED", cachingStatus: "ALLOWED", fullContentStatus: "ALLOWED",
    permissionStatus: "ALLOWED", policyVerifiedAt: new Date(), policyContentHash: "fixture",
    attributionTemplate: "Source: Press Information Bureau fixture", autoImportEnabled: true,
    isEnabled: true, autoPublishEnabled: true, nextFetchAt: new Date("2099-01-01"),
  }).returning();
  const pubResult = await publishAutomatedArticle({
    source: pib,
    canonicalUrl: `https://pib.gov.in/PressReleasePage.aspx?PRID=${uniqueId}`,
    externalId: uniqueId,
    content: {
      headline: `E2E Test: Ministry of Finance Reports Industrial Investment Growth (${uniqueId})`,
      rightsEvidence: `https://pib.gov.in/PressReleasePage.aspx?PRID=${uniqueId}`,
      subheadline: "Ministry of Finance",
      paragraphs: [
        "The Ministry of Finance reported steady industrial capital formation and improved tax compliance across manufacturing corridors during the latest quarterly review.",
        "Official figures released through the Press Information Bureau confirm increased infrastructure disbursements for logistics, power transmission, and micro, small, and medium enterprises.",
        "Policy coordination between central ministries and state industrial boards continues to focus on export competitiveness and domestic supply-chain resilience.",
      ],
      publishedAt: new Date(),
      issuingDepartment: "Ministry of Finance",
      authorName: "Press Information Bureau (PIB)",
    },
    categoryHint: "economy",
  });

  assert.equal(pubResult.outcome, "published", `Expected published, got ${pubResult.outcome}: ${pubResult.reasons.join("; ")}`);
  assert.ok(pubResult.articleId && pubResult.slug, "Published article ID and slug must be returned");

  const [saved] = await db.select().from(articles).where(eq(articles.id, pubResult.articleId!)).limit(1);
  assert.ok(saved, "Published article must exist in PostgreSQL");
  assert.equal(saved.status, "published");
  assert.equal(saved.automationStatus, "auto_published");
  assert.ok(saved.attributionText?.includes("Press Information Bureau"), "Mandatory PIB attribution must be stored");
  assert.ok(saved.seoTitle && saved.seoDescription, "SEO metadata must be generated");

  // 2. Negative E2E: Unlicensed third-party source (Mint) must be blocked
  const [mint] = await db.select().from(newsSources).where(eq(newsSources.slug, "mint-rss")).limit(1);
  assert.ok(mint, "Mint source must exist in news_sources");

  const blockedPub = await publishAutomatedArticle({
    source: mint,
    canonicalUrl: `https://www.livemint.com/markets/test-${uniqueId}.html`,
    externalId: `mint-${uniqueId}`,
    content: {
      headline: `Blocked Test: Third-party Commercial Article (${uniqueId})`,
      paragraphs: ["This third-party article body must never be automatically republished."],
      publishedAt: new Date(),
    },
  });
  assert.equal(blockedPub.outcome, "blocked", "Unlicensed third-party article must be blocked");

  const manualBypass = await enforceArticleComplianceBeforePublish({
    sourceId: mint.id,
    contentOrigin: "automated_desk",
    publishingMode: "FULL_CONTENT",
    attributionText: "Mint",
  });
  assert.equal(manualBypass.ok, false, "Manual/bulk publish API must also block unlicensed source");

  // Only the dedicated local test database and this run\x27s fixture are modified.
  await db.delete(adminAuditLogs).where(eq(adminAuditLogs.entityId, String(saved.id)));
  await db.delete(articles).where(eq(articles.id, saved.id));

  await db.delete(newsSources).where(eq(newsSources.id, pib.id));
  console.log("E2E Acceptance Test PASSED (Positive auto-publish + Negative third-party block verified).");
  await pool.end();
}

main().catch(async (err) => {
  console.error("E2E Acceptance Test FAILED:", err);
  await pool.end();
  process.exit(1);
});
