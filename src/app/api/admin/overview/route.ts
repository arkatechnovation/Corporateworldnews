import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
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
import { requireStaff } from "@/lib/admin-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireStaff("reporter");
  if (errorResponse) return errorResponse;

  const [
    statusCounts,
    activeAlerts,
    activeLive,
    marketRows,
    subscriberCount,
    unreadMessages,
    recentLogs,
    recentArticles,
  ] = await Promise.all([
    db
      .select({ status: articles.status, count: sql<number>`count(*)::int` })
      .from(articles)
      .groupBy(articles.status),
    db.select().from(breakingAlerts).where(eq(breakingAlerts.isActive, true)).orderBy(desc(breakingAlerts.updatedAt)),
    db.select().from(liveBlogs).where(eq(liveBlogs.status, "live")),
    db.select().from(marketInstruments).orderBy(desc(marketInstruments.updatedAt)).limit(5),
    db.select({ count: sql<number>`count(*)::int` }).from(newsletterSubscribers),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(contactMessages)
      .where(eq(contactMessages.status, "new")),
    db.select().from(adminAuditLogs).orderBy(desc(adminAuditLogs.createdAt)).limit(12),
    db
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
      .limit(8),
  ]);

  const countsByStatus: Record<string, number> = {};
  for (const row of statusCounts) {
    countsByStatus[row.status] = row.count;
  }

  return NextResponse.json({
    counts: countsByStatus,
    activeAlerts,
    activeLive,
    marketLastUpdated: marketRows[0]?.updatedAt ?? null,
    subscriberCount: subscriberCount[0]?.count ?? 0,
    unreadMessages: unreadMessages[0]?.count ?? 0,
    recentLogs,
    recentArticles,
  });
}
