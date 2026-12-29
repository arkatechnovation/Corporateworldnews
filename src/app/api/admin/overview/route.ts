import { NextResponse } from "next/server";
import { and, desc, eq, gt, isNull, lte, or, sql } from "drizzle-orm";
import {
  db,
  articles,
  breakingAlerts,
  liveBlogs,
  marketInstruments,
  newsletterSubscribers,
  contactMessages,
  adminAuditLogs,
} from "@/db";
import { canAccessModule, type AdminModule } from "@/lib/admin-access";
import { requireStaff } from "@/lib/admin-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  const { session, errorResponse } = await requireStaff("reporter", "dashboard");
  if (errorResponse || !session) return errorResponse!;

  const read = <T>(moduleId: AdminModule, query: PromiseLike<T[]>): PromiseLike<T[]> =>
    canAccessModule(session, moduleId) ? query : Promise.resolve([]);

  const [
    statusCounts,
    activeAlerts,
    activeLive,
    marketRows,
  ] = await Promise.all([
    read("articles", db
      .select({ status: articles.status, count: sql<number>`count(*)::int` })
      .from(articles)
      .groupBy(articles.status)),
    read("breaking", db.select({ id: breakingAlerts.id, label: breakingAlerts.label, headline: breakingAlerts.headline, isActive: breakingAlerts.isActive }).from(breakingAlerts).where(and(eq(breakingAlerts.isActive, true), lte(breakingAlerts.startsAt, new Date()), or(isNull(breakingAlerts.expiresAt), gt(breakingAlerts.expiresAt, new Date())))).orderBy(desc(breakingAlerts.updatedAt))),
    read("live", db.select({ id: liveBlogs.id, slug: liveBlogs.slug, title: liveBlogs.title }).from(liveBlogs).where(eq(liveBlogs.status, "live"))),
    read("markets", db.select({ updatedAt: sql<Date | null>`max(${marketInstruments.updatedAt})` }).from(marketInstruments)),
  ]);
  const [
    subscriberCount,
    unreadMessages,
    recentLogs,
    recentArticles,
  ] = await Promise.all([
    read("audience", db.select({ count: sql<number>`count(*)::int` }).from(newsletterSubscribers)),
    read("audience", db
      .select({ count: sql<number>`count(*)::int` })
      .from(contactMessages)
      .where(eq(contactMessages.status, "new"))),
    read("audit", db.select({ id: adminAuditLogs.id, staffName: adminAuditLogs.staffName, action: adminAuditLogs.action, entityType: adminAuditLogs.entityType, createdAt: adminAuditLogs.createdAt }).from(adminAuditLogs).orderBy(desc(adminAuditLogs.createdAt)).limit(12)),
    read("articles", db
      .select({
        id: articles.id,
        slug: articles.slug,
        title: articles.title,
        status: articles.status,
        updatedAt: articles.updatedAt,
        isPremium: articles.isPremium,
      })
      .from(articles)
      .orderBy(desc(articles.updatedAt))
      .limit(8)),
  ]);

  const countsByStatus: Record<string, number> = {};
  for (const row of statusCounts) {
    countsByStatus[row.status] = row.count;
  }

  return NextResponse.json({
    counts: canAccessModule(session, "articles") ? countsByStatus : {},
    activeAlerts: canAccessModule(session, "breaking") ? activeAlerts : [],
    activeLive: canAccessModule(session, "live") ? activeLive : [],
    marketLastUpdated: canAccessModule(session, "markets") ? marketRows[0]?.updatedAt ?? null : null,
    subscriberCount: canAccessModule(session, "audience") ? subscriberCount[0]?.count ?? 0 : 0,
    unreadMessages: canAccessModule(session, "audience") ? unreadMessages[0]?.count ?? 0 : 0,
    recentLogs: canAccessModule(session, "audit") ? recentLogs : [],
    recentArticles: canAccessModule(session, "articles") ? recentArticles : [],
  });
}
