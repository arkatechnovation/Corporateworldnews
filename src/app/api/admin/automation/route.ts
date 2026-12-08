import { NextResponse } from "next/server";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  articles,
  automationSettings,
  discoveredItems,
  importJobs,
  newsSources,
  workerHeartbeats,
} from "@/db";
import { recordAudit, requireStaff } from "@/lib/admin-helpers";
import { getAiBudgetStatus } from "@/lib/automation/ai-provider";
import { auditExistingContent } from "@/lib/automation/compliance";
import { getConnectorForSourceType } from "@/lib/automation/connectors";
import { monitorSourcePolicy } from "@/lib/automation/connectors/base";
import { validateExternalUrl } from "@/lib/automation/security";
import { processDiscoveredItem, syncSource } from "@/lib/automation/worker";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireStaff("editor", "automation");
  if (errorResponse) return errorResponse;

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [
    sources,
    jobs,
    stageCounts,
    todayPub,
    totalAutoPub,
    exceptions,
    heartbeats,
    settingsRows,
    aiBudget,
    contentAudit,
  ] = await Promise.all([
    db.select().from(newsSources).orderBy(desc(newsSources.priority), desc(newsSources.id)),
    db.select().from(importJobs).orderBy(desc(importJobs.startedAt)).limit(30),
    db
      .select({ stage: discoveredItems.stage, count: sql<number>`count(*)::int` })
      .from(discoveredItems)
      .groupBy(discoveredItems.stage),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(articles)
      .where(
        and(
          eq(articles.status, "published"),
          eq(articles.automationStatus, "auto_published"),
          gte(articles.publishedAt, startOfDay)
        )
      ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(articles)
      .where(and(eq(articles.status, "published"), eq(articles.automationStatus, "auto_published"))),
    db
      .select()
      .from(discoveredItems)
      .where(inArray(discoveredItems.stage, ["QUARANTINED", "BLOCKED", "FAILED"]))
      .orderBy(desc(discoveredItems.updatedAt))
      .limit(40),
    db.select().from(workerHeartbeats).orderBy(desc(workerHeartbeats.lastHeartbeatAt)).limit(5),
    db.select().from(automationSettings),
    getAiBudgetStatus(),
    auditExistingContent(),
  ]);

  const countsByStage: Record<string, number> = {};
  for (const r of stageCounts) countsByStage[r.stage] = r.count;

  const settings: Record<string, unknown> = {};
  for (const s of settingsRows) settings[s.key] = s.value;

  return NextResponse.json({
    overview: {
      countsByStage,
      todayAutoPublished: todayPub[0]?.count ?? 0,
      totalAutoPublished: totalAutoPub[0]?.count ?? 0,
      enabledSources: sources.filter((s) => s.isEnabled).length,
      totalSources: sources.length,
    },
    sources,
    jobs,
    exceptions,
    heartbeats,
    settings,
    aiBudget,
    contentAudit,
  });
}

const sourcePatchSchema = z.object({
  id: z.number().int().positive(),
  isEnabled: z.boolean().optional(),
  autoImportEnabled: z.boolean().optional(),
  autoPublishEnabled: z.boolean().optional(),
  fetchIntervalMinutes: z.number().int().min(5).max(1440).optional(),
  feedUrl: z.string().trim().nullable().optional(),
  apiEndpoint: z.string().trim().nullable().optional(),
  publishingMode: z
    .enum([
      "FULL_CONTENT",
      "FULL_CONTENT_UNMODIFIED",
      "ORIGINAL_REPORTING",
      "DATA_DRIVEN_ARTICLE",
      "METADATA_ONLY",
      "LINK_ONLY",
      "QUARANTINED",
      "BLOCKED",
    ])
    .optional(),
});

export async function POST(request: Request) {
  const { session, errorResponse } = await requireStaff("editor", "automation");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();
    const action = String(body.action || "");

    if (action === "update_setting") {
      const key = String(body.key || "").trim();
      const allowedKeys = new Set([
        "global_automation_enabled",
        "global_auto_publish_enabled",
        "ai_enabled",
        "image_import_enabled",
        "emergency_pause",
        "max_publish_per_hour",
      ]);
      if (!allowedKeys.has(key)) {
        return NextResponse.json({ error: "Unsupported setting key." }, { status: 400 });
      }
      if (key === "max_publish_per_hour" ? !z.number().int().min(1).max(200).safeParse(body.value).success : typeof body.value !== "boolean") {
        return NextResponse.json({ error: "Invalid setting value." }, { status: 400 });
      }
      await db
        .insert(automationSettings)
        .values({ key, value: body.value, updatedBy: session.id, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: automationSettings.key,
          set: { value: body.value, updatedBy: session.id, updatedAt: new Date() },
        });
      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: `automation.setting.${key}`,
        entityType: "automation_settings",
        entityId: key,
        details: { value: body.value },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "update_source") {
      const parsed = sourcePatchSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid source update." }, { status: 400 });
      }
      const d = parsed.data;
      if (d.feedUrl) {
        const check = await validateExternalUrl(d.feedUrl);
        if (!check.ok) return NextResponse.json({ error: `Invalid feedUrl: ${check.reason}` }, { status: 400 });
      }
      if (d.apiEndpoint) {
        const check = await validateExternalUrl(d.apiEndpoint);
        if (!check.ok) return NextResponse.json({ error: `Invalid apiEndpoint: ${check.reason}` }, { status: 400 });
      }
      await db
        .update(newsSources)
        .set({
          ...(d.isEnabled !== undefined ? { isEnabled: d.isEnabled } : {}),
          ...(d.autoImportEnabled !== undefined ? { autoImportEnabled: d.autoImportEnabled } : {}),
          ...(d.autoPublishEnabled !== undefined ? { autoPublishEnabled: d.autoPublishEnabled } : {}),
          ...(d.fetchIntervalMinutes !== undefined ? { fetchIntervalMinutes: d.fetchIntervalMinutes } : {}),
          ...(d.feedUrl !== undefined ? { feedUrl: d.feedUrl } : {}),
          ...(d.apiEndpoint !== undefined ? { apiEndpoint: d.apiEndpoint } : {}),
          ...(d.publishingMode !== undefined ? { publishingMode: d.publishingMode } : {}),
          updatedAt: new Date(),
        })
        .where(eq(newsSources.id, d.id));
      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "automation.source_updated",
        entityType: "news_sources",
        entityId: String(d.id),
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "test_source") {
      const sourceId = Number(body.sourceId);
      const [source] = await db.select().from(newsSources).where(eq(newsSources.id, sourceId)).limit(1);
      if (!source) return NextResponse.json({ error: "Source not found." }, { status: 404 });
      const connector = getConnectorForSourceType(source.sourceType);
      const res = await connector.testConnectivity(source);
      return NextResponse.json({ result: res });
    }

    if (action === "sync_source") {
      const sourceId = Number(body.sourceId);
      const res = await syncSource(sourceId, { force: true });
      const pending = await db
        .select({ id: discoveredItems.id })
        .from(discoveredItems)
        .where(and(eq(discoveredItems.sourceId, sourceId), eq(discoveredItems.stage, "DISCOVERED")))
        .limit(10);
      let published = 0;
      for (const item of pending) {
        const stage = await processDiscoveredItem(item.id, `admin-${session.id}`);
        if (stage === "PUBLISHED") published += 1;
      }
      return NextResponse.json({ result: { ...res, published } });
    }

    if (action === "check_policy") {
      const sourceId = Number(body.sourceId);
      const [source] = await db.select().from(newsSources).where(eq(newsSources.id, sourceId)).limit(1);
      if (!source) return NextResponse.json({ error: "Source not found." }, { status: 404 });
      const res = await monitorSourcePolicy(source);
      return NextResponse.json({ result: res });
    }

    if (action === "retry_item" || action === "reject_item") {
      const itemId = Number(body.itemId);
      if (action === "reject_item") {
        await db
          .update(discoveredItems)
          .set({ stage: "SKIPPED", updatedAt: new Date() })
          .where(eq(discoveredItems.id, itemId));
        return NextResponse.json({ ok: true });
      }
      await db
        .update(discoveredItems)
        .set({ stage: "RETRY_PENDING", nextRetryAt: new Date(), isPermanentError: false, updatedAt: new Date() })
        .where(eq(discoveredItems.id, itemId));
      const stage = await processDiscoveredItem(itemId, `admin-retry-${session.id}`);
      return NextResponse.json({ ok: true, stage });
    }

    if (action === "quarantine_articles") {
      const ids = z.array(z.number().int().positive()).min(1).parse(body.articleIds);
      await db
        .update(articles)
        .set({
          status: "archived",
          complianceStatus: "quarantined",
          updatedAt: new Date(),
          updatedBy: session.id,
        })
        .where(inArray(articles.id, ids));
      invalidateNewsroomCache([CACHE_TAGS.articles, CACHE_TAGS.home], ["/", "/latest"]);
      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "automation.quarantine_articles",
        entityType: "article",
        details: { ids },
      });
      return NextResponse.json({ ok: true, count: ids.length });
    }

    return NextResponse.json({ error: "Unsupported automation action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Automation action failed." },
      { status: 500 }
    );
  }
}
