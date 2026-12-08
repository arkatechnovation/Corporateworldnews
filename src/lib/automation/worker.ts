import { randomUUID } from "node:crypto";
import os from "node:os";
import { and, asc, eq, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { pool, db, discoveredItems, importJobs, newsSources, workerHeartbeats } from "@/db";
import { evaluateSourceCompliance } from "./compliance";
import { getAutomationConfig } from "./config";
import { getConnectorForSourceType } from "./connectors";
import { monitorSourcePolicy } from "./connectors/base";
import { canonicalizeUrl, checkDuplicateCandidate, normalizeHeadlineForHash, sha256 } from "./dedup";
import { assignEventCluster, buildCorroboratedGdeltReport } from "./original-reporting";
import { getAutomationSetting, publishAutomatedArticle } from "./publisher";
import { redactSecrets } from "./security";
import type { ErrorClassification, PipelineStage, PublishingMode } from "./types";

const LEASE_DURATION_MS = 120_000;

export function classifyError(err: unknown): { code: ErrorClassification; permanent: boolean; message: string } {
  const msg = redactSecrets(err instanceof Error ? err.message : String(err));
  const lower = msg.toLowerCase();

  if (lower.includes("429") || lower.includes("rate limit")) {
    return { code: "RATE_LIMIT", permanent: false, message: msg };
  }
  if (lower.includes("timeout") || lower.includes("aborted")) {
    return { code: "TIMEOUT", permanent: false, message: msg };
  }
  if (lower.includes("enotfound") || lower.includes("dns")) {
    return { code: "DNS_FAILURE", permanent: false, message: msg };
  }
  if (lower.includes("prohibited") || lower.includes("permission") || lower.includes("copyright") || lower.includes("403") || lower.includes("401")) {
    return { code: "COPYRIGHT_RESTRICTION", permanent: true, message: msg };
  }
  if (lower.includes("404") || lower.includes("410")) {
    return { code: "PERMANENT_FAILURE", permanent: true, message: msg };
  }
  return { code: "TEMPORARY_NETWORK", permanent: false, message: msg };
}

export async function sendWorkerHeartbeat(workerId: string, activeJobs: number, status = "running") {
  const now = new Date();
  await db
    .insert(workerHeartbeats)
    .values({
      workerId,
      hostname: os.hostname(),
      pid: process.pid,
      status,
      activeJobs,
      lastHeartbeatAt: now,
      startedAt: now,
    })
    .onConflictDoUpdate({
      target: workerHeartbeats.workerId,
      set: {
        status,
        activeJobs,
        lastHeartbeatAt: now,
      },
    });
}

export async function recoverStaleLeases(): Promise<number> {
  const now = new Date();
  const staleStages: PipelineStage[] = [
    "FETCHING",
    "NORMALIZING",
    "RIGHTS_CHECKING",
    "PROCESSING",
    "QUALITY_CHECKING",
    "PUBLISHING",
  ];
  await db.update(discoveredItems).set({
    stage: "FAILED", errorMessage: "Lease expired at retry limit.", leaseOwner: null, leaseExpiresAt: null,
  }).where(and(inArray(discoveredItems.stage, staleStages), lte(discoveredItems.leaseExpiresAt, now),
    sql`${discoveredItems.attempts} >= ${discoveredItems.maxAttempts}`));
  const recovered = await db
    .update(discoveredItems)
    .set({
      stage: "RETRY_PENDING",
      leaseOwner: null,
      leaseExpiresAt: null,
      nextRetryAt: now,
      updatedAt: now,
    })
    .where(and(inArray(discoveredItems.stage, staleStages), lte(discoveredItems.leaseExpiresAt, now)))
    .returning({ id: discoveredItems.id });

  return recovered.length;
}

export async function syncSource(sourceId: number, options?: { force?: boolean }): Promise<{
  jobId: number;
  discovered: number;
  duplicate: number;
  blocked: number;
  error?: string;
}> {
  const cfg = getAutomationConfig();
  const [source] = await db.select().from(newsSources).where(eq(newsSources.id, sourceId)).limit(1);
  if (!source) throw new Error(`Source ${sourceId} not found.`);

  const now = new Date();
  const [job] = await db
    .insert(importJobs)
    .values({
      sourceId: source.id,
      jobType: options?.force ? "manual_sync" : "source_sync",
      status: "running",
      startedAt: now,
    })
    .returning({ id: importJobs.id });

  const startMs = Date.now();
  let discoveredCount = 0;
  let duplicateCount = 0;
  let blockedCount = 0;

  try {
    const compliance = evaluateSourceCompliance(source, source.publishingMode as PublishingMode);
    if (!source.isEnabled || !source.autoImportEnabled || (source.sourceType === "pib_rss" && !getAutomationConfig().PIB_ENABLED) || !compliance.allowed) {
      blockedCount = 1;
      await db
        .update(importJobs)
        .set({
          status: "blocked",
          finishedAt: new Date(),
          durationMs: Date.now() - startMs,
          blockedCount: 1,
          errorCode: "COPYRIGHT_RESTRICTION",
          errorMessage: compliance.reasons.join(" "),
        })
        .where(eq(importJobs.id, job.id));
      await db.update(newsSources).set({ nextFetchAt: new Date(Date.now() + source.fetchIntervalMinutes * 60_000) }).where(eq(newsSources.id, source.id));
      return { jobId: job.id, discovered: 0, duplicate: 0, blocked: 1, error: compliance.reasons.join(" ") };
    }

    const connector = getConnectorForSourceType(source.sourceType);
    const maxItems = Math.min(source.maximumArticlesPerRun || 30, cfg.NEWS_MAX_ARTICLES_PER_RUN);
    const candidates = await connector.discover(source, maxItems);

    const lookbackCutoff = cfg.NEWS_INITIAL_BACKFILL_ENABLED
      ? 0
      : Date.now() - cfg.NEWS_INITIAL_LOOKBACK_HOURS * 3600 * 1000;

    for (const c of candidates) {
      if (lookbackCutoff > 0 && c.publishedAt && c.publishedAt.getTime() < lookbackCutoff) {
        continue;
      }
      const canonicalUrl = canonicalizeUrl(c.canonicalUrl);
      const urlHash = sha256(canonicalUrl);
      const headlineHash = sha256(normalizeHeadlineForHash(c.headline));

      const dup = await checkDuplicateCandidate({
        canonicalUrl,
        headline: c.headline,
        externalId: c.externalId,
      });
      if (dup.isDuplicate) {
        duplicateCount += 1;
        continue;
      }

      const inserted = await db
        .insert(discoveredItems)
        .values({
          sourceId: source.id,
          externalId: c.externalId,
          canonicalUrl,
          urlHash,
          headline: c.headline,
          headlineHash,
          rawSummary: c.summary,
          rawPayload: c.rawPayload ?? null,
          rawImageUrl: c.imageUrl ?? null,
          language: c.language || "en",
          publishedAt: c.publishedAt,
          stage: "DISCOVERED",
          maxAttempts: cfg.NEWS_MAX_RETRIES,
        })
        .onConflictDoNothing({ target: discoveredItems.urlHash })
        .returning({ id: discoveredItems.id });

      if (inserted.length) {
        discoveredCount += 1;
      } else {
        duplicateCount += 1;
      }
    }

    const nextFetch = new Date(Date.now() + source.fetchIntervalMinutes * 60 * 1000);
    await db
      .update(newsSources)
      .set({
        lastFetchedAt: now,
        lastSuccessfulFetchAt: now,
        nextFetchAt: nextFetch,
        consecutiveFailures: 0,
        circuitOpenUntil: null,
        lastError: null,
        updatedAt: now,
      })
      .where(eq(newsSources.id, source.id));

    await db
      .update(importJobs)
      .set({
        status: "completed",
        finishedAt: new Date(),
        durationMs: Date.now() - startMs,
        discoveredCount,
        duplicateCount,
        blockedCount,
      })
      .where(eq(importJobs.id, job.id));

    return { jobId: job.id, discovered: discoveredCount, duplicate: duplicateCount, blocked: blockedCount };
  } catch (err) {
    const classified = classifyError(err);
    const failures = source.consecutiveFailures + 1;
    const cooldownMin = Math.min(120, Math.pow(2, Math.min(failures, 6)) * 2);
    const circuitOpenUntil = failures >= 3 ? new Date(Date.now() + cooldownMin * 60 * 1000) : null;

    await db
      .update(newsSources)
      .set({
        lastFetchedAt: now,
        nextFetchAt: new Date(Date.now() + cooldownMin * 60 * 1000),
        ...(classified.permanent ? { isEnabled: false } : {}),
        consecutiveFailures: failures,
        circuitOpenUntil,
        lastError: classified.message,
        updatedAt: now,
      })
      .where(eq(newsSources.id, source.id));

    await db
      .update(importJobs)
      .set({
        status: "failed",
        finishedAt: new Date(),
        durationMs: Date.now() - startMs,
        errorCode: classified.code,
        errorMessage: classified.message,
      })
      .where(eq(importJobs.id, job.id));

    return { jobId: job.id, discovered: discoveredCount, duplicate: duplicateCount, blocked: blockedCount, error: classified.message };
  }
}

export async function processDiscoveredItem(itemId: number, workerId: string): Promise<PipelineStage> {
  const now = new Date();
  workerId = randomUUID();
  const leaseExpiresAt = new Date(Date.now() + LEASE_DURATION_MS);

  // Acquire lease atomically
  const [item] = await db
    .update(discoveredItems)
    .set({
      stage: "FETCHING",
      leaseOwner: workerId,
      leaseExpiresAt,
      heartbeatAt: now,
      attempts: sql`${discoveredItems.attempts} + 1`,
      updatedAt: now,
    })
    .where(
      and(
        eq(discoveredItems.id, itemId),
        inArray(discoveredItems.stage, ["DISCOVERED", "RETRY_PENDING"]),
        or(isNull(discoveredItems.leaseExpiresAt), lte(discoveredItems.leaseExpiresAt, now))
      )
    )
    .returning();

  if (!item) return "SKIPPED";

  const owned = and(eq(discoveredItems.id, item.id), eq(discoveredItems.leaseOwner, workerId), eq(discoveredItems.attempts, item.attempts));
  const renewal = setInterval(() => {
    void db.update(discoveredItems).set({ leaseExpiresAt: new Date(Date.now() + LEASE_DURATION_MS), heartbeatAt: new Date() }).where(owned).catch(() => undefined);
  }, LEASE_DURATION_MS / 3);
  try {
    const [source] = await db.select().from(newsSources).where(eq(newsSources.id, item.sourceId)).limit(1);
    if (!source) {
      await db.update(discoveredItems).set({ stage: "FAILED", errorCode: "PERMANENT_FAILURE", errorMessage: "Source missing.", leaseOwner: null, leaseExpiresAt: null }).where(owned);
      return "FAILED";
    }

    const compliance = evaluateSourceCompliance(source, source.publishingMode as PublishingMode);
    if (!source.isEnabled || !source.autoImportEnabled || (source.sourceType === "pib_rss" && !getAutomationConfig().PIB_ENABLED) || !compliance.allowed) {
      const nextStage: PipelineStage = compliance.requiresQuarantine ? "QUARANTINED" : "BLOCKED";
      await db
        .update(discoveredItems)
        .set({
          stage: nextStage,
          complianceResult: compliance as unknown as Record<string, unknown>,
          errorCode: "COPYRIGHT_RESTRICTION",
          errorMessage: compliance.reasons.join(" "),
          isPermanentError: true,
          leaseOwner: null,
          leaseExpiresAt: null,
          updatedAt: new Date(),
        })
        .where(owned);
      return nextStage;
    }

    const connector = getConnectorForSourceType(source.sourceType);
    let content = await connector.fetchContent(source, {
      externalId: item.externalId || String(item.id),
      canonicalUrl: item.canonicalUrl,
      headline: item.headline,
      summary: item.rawSummary,
      publishedAt: item.publishedAt ?? null,
      imageUrl: item.rawImageUrl,
      language: item.language,
      rawPayload: item.rawPayload || undefined,
    });

    // Enforce lookback window against the actual extracted publication timestamp
    const cfg = getAutomationConfig();
    if (!cfg.NEWS_INITIAL_BACKFILL_ENABLED) {
      const lookbackCutoff = Date.now() - cfg.NEWS_INITIAL_LOOKBACK_HOURS * 3600 * 1000;
      if (!content.publishedAt || Number.isNaN(content.publishedAt.getTime()) || content.publishedAt.getTime() < lookbackCutoff) {
        await db
          .update(discoveredItems)
          .set({
            stage: "SKIPPED",
            publishedAt: content.publishedAt ?? item.publishedAt ?? null,
            errorMessage: `Outside ${cfg.NEWS_INITIAL_LOOKBACK_HOURS}-hour lookback window or missing publication timestamp.`,
            leaseOwner: null,
            leaseExpiresAt: null,
            updatedAt: new Date(),
          })
          .where(owned);
        return "SKIPPED";
      }
    }

    // Event clustering & GDELT corroborated original reporting check
    const cluster = await assignEventCluster({
      headline: content.headline,
      topic: source.name,
      categorySlug: "economy",
    });

    await db
      .update(discoveredItems)
      .set({ eventClusterId: cluster.clusterId, stage: "PROCESSING", updatedAt: new Date() })
      .where(owned);

    if (source.sourceType === "gdelt_api") {
      const orig = await buildCorroboratedGdeltReport();
      if (!orig.sufficient || !orig.content) {
        await db
          .update(discoveredItems)
          .set({
            stage: "SKIPPED",
            errorMessage: orig.reason || "Insufficient corroboration for original reporting.",
            leaseOwner: null,
            leaseExpiresAt: null,
            updatedAt: new Date(),
          })
          .where(owned);
        return "SKIPPED";
      }
      content = orig.content;
    }

    const dup = await checkDuplicateCandidate({
      canonicalUrl: item.canonicalUrl,
      headline: content.headline,
      externalId: item.externalId ?? undefined,
      excludeDiscoveredId: item.id,
    });

    if (dup.isDuplicate) {
      await db
        .update(discoveredItems)
        .set({
          stage: "DUPLICATE",
          publishedArticleId: dup.existingArticleId ?? null,
          leaseOwner: null,
          leaseExpiresAt: null,
          updatedAt: new Date(),
        })
        .where(owned);
      return "DUPLICATE";
    }

    const pub = await publishAutomatedArticle({
      source,
      canonicalUrl: item.canonicalUrl,
      externalId: item.externalId || String(item.id),
      content,
      eventClusterId: cluster.clusterId,
      existingArticleIdForUpdate: dup.isUpdate ? dup.existingArticleId : null,
    });

    if (pub.outcome === "rate_limited") {
      const stage = item.attempts < item.maxAttempts ? "RETRY_PENDING" : "FAILED";
      await db
        .update(discoveredItems)
        .set({
          stage,
          nextRetryAt: new Date(Date.now() + 15 * 60 * 1000),
          errorMessage: pub.reasons.join(" "),
          leaseOwner: null,
          leaseExpiresAt: null,
          updatedAt: new Date(),
        })
        .where(owned);
      return stage;
    }

    const finalStage: PipelineStage =
      pub.outcome === "published" ? "PUBLISHED" : pub.outcome === "quarantined" ? "QUARANTINED" : "BLOCKED";

    await db
      .update(discoveredItems)
      .set({
        stage: finalStage,
        publishedArticleId: pub.articleId ?? null,
        errorMessage: pub.reasons.length ? pub.reasons.join(" ") : null,
        leaseOwner: null,
        leaseExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(owned);

    return finalStage;
  } catch (err) {
    const classified = classifyError(err);
    const shouldRetry = !classified.permanent && item.attempts < item.maxAttempts;
    const backoffMs = Math.min(3600_000, Math.pow(2, item.attempts) * 30_000 + Math.floor(Math.random() * 10_000));
    const nextStage: PipelineStage = shouldRetry ? "RETRY_PENDING" : "FAILED";

    await db
      .update(discoveredItems)
      .set({
        stage: nextStage,
        errorCode: classified.code,
        errorMessage: classified.message,
        isPermanentError: classified.permanent,
        nextRetryAt: shouldRetry ? new Date(Date.now() + backoffMs) : null,
        leaseOwner: null,
        leaseExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(owned);

    return nextStage;
  } finally {
    clearInterval(renewal);
  }
}

export async function runAutomationCycle(workerId: string): Promise<{
  skipped?: string;
  recoveredLeases: number;
  sourcesSynced: number;
  itemsProcessed: number;
  published: number;
}> {
  const client = await pool.connect();
  try {
    const lock = await client.query("SELECT pg_try_advisory_lock(78194031) AS acquired");
    if (!lock.rows[0].acquired) return { skipped: "cycle_running", recoveredLeases: 0, sourcesSynced: 0, itemsProcessed: 0, published: 0 };
    try {
      return await runClaimedCycle(workerId);
    } finally {
      await client.query("SELECT pg_advisory_unlock(78194031)");
    }
  } finally {
    client.release();
  }
}

async function runClaimedCycle(workerId: string) {
  const cfg = getAutomationConfig();
  const enabled = await getAutomationSetting<boolean>("global_automation_enabled", cfg.NEWS_AUTOMATION_ENABLED);
  const emergencyPause = await getAutomationSetting<boolean>("emergency_pause", false);

  if (!cfg.NEWS_AUTOMATION_ENABLED || !enabled || emergencyPause) {
    await sendWorkerHeartbeat(workerId, 0, "paused");
    return { skipped: emergencyPause ? "emergency_pause" : "global_disabled", recoveredLeases: 0, sourcesSynced: 0, itemsProcessed: 0, published: 0 };
  }

  await sendWorkerHeartbeat(workerId, 0, "running");
  const recoveredLeases = await recoverStaleLeases();

  const now = new Date();
  const dueSources = await db
    .select()
    .from(newsSources)
    .where(
      and(
        eq(newsSources.isEnabled, true),
        eq(newsSources.autoImportEnabled, true),
        or(isNull(newsSources.nextFetchAt), lte(newsSources.nextFetchAt, now)),
        or(isNull(newsSources.circuitOpenUntil), lte(newsSources.circuitOpenUntil, now))
      )
    )
    .orderBy(asc(newsSources.priority));

  let sourcesSynced = 0;
  for (const src of dueSources) {

    // Periodic policy monitoring every 7 days if enabled
    if (
      cfg.NEWS_POLICY_MONITOR_ENABLED &&
      src.copyrightPolicyUrl &&
      (!src.policyVerifiedAt || Date.now() - new Date(src.policyVerifiedAt).getTime() > 7 * 24 * 3600 * 1000)
    ) {
      await monitorSourcePolicy(src);
    }
    await syncSource(src.id);
    sourcesSynced += 1;
  }

  const pendingItems = await db
    .select({ id: discoveredItems.id })
    .from(discoveredItems)
    .where(
      and(
        inArray(discoveredItems.stage, ["DISCOVERED", "RETRY_PENDING"]),
        or(isNull(discoveredItems.nextRetryAt), lte(discoveredItems.nextRetryAt, new Date()))
      )
    )
    .orderBy(asc(discoveredItems.discoveredAt))
    .limit(cfg.NEWS_MAX_ARTICLES_PER_RUN);

  let itemsProcessed = 0;
  let published = 0;
  const concurrency = Math.max(1, cfg.NEWS_WORKER_CONCURRENCY);

  for (let i = 0; i < pendingItems.length; i += concurrency) {
    const batch = pendingItems.slice(i, i + concurrency);
    await sendWorkerHeartbeat(workerId, batch.length, "processing");
    const outcomes = await Promise.all(batch.map((b) => processDiscoveredItem(b.id, workerId)));
    itemsProcessed += outcomes.length;
    published += outcomes.filter((o) => o === "PUBLISHED").length;
  }

  await sendWorkerHeartbeat(workerId, 0, "idle");
  return { recoveredLeases, sourcesSynced, itemsProcessed, published };
}
