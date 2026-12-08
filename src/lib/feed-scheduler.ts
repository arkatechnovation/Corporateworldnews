import { enforceArticleComplianceBeforePublish } from "./automation/compliance";
import { and, eq, lte, isNotNull } from "drizzle-orm";
import { db, articles, categories, adminAuditLogs } from "@/db";
import { CACHE_TAGS, invalidateNewsroomCache } from "./cache";
import { ensureFreshOpenData } from "./open-data";

const runtime = globalThis as typeof globalThis & { newsroomTimer?: NodeJS.Timeout };

export async function publishDueScheduledArticles(): Promise<number> {
  const now = new Date();
  const due = await db
    .select()
    .from(articles)
    .where(
      and(
        eq(articles.status, "scheduled"),
        isNotNull(articles.scheduledFor),
        lte(articles.scheduledFor, now)
      )
    );

  if (due.length === 0) return 0;

  const tagsToInvalidate: string[] = [CACHE_TAGS.articles, CACHE_TAGS.home];
  const pathsToInvalidate: string[] = ["/"];

  let published = 0;
  for (const item of due) {
    if (!(await enforceArticleComplianceBeforePublish(item)).ok) continue;
    const changed = await db
      .update(articles)
      .set({
        status: "published",
        publishedAt: now,
        scheduledFor: null,
        updatedAt: now,
      })
      .where(and(eq(articles.id, item.id), eq(articles.status, "scheduled"), eq(articles.scheduledFor, item.scheduledFor!))).returning({ id: articles.id });
    if (!changed.length) continue;
    published++;

    const [cat] = await db
      .select({ slug: categories.slug })
      .from(categories)
      .where(eq(categories.id, item.categoryId))
      .limit(1);

    tagsToInvalidate.push(CACHE_TAGS.article(item.slug));
    pathsToInvalidate.push(`/article/${item.slug}`);
    if (cat?.slug) {
      tagsToInvalidate.push(CACHE_TAGS.category(cat.slug));
      pathsToInvalidate.push(`/${cat.slug}`);
    }

    await db.insert(adminAuditLogs).values({
      staffUserId: null,
      staffName: "Scheduler Cron",
      action: "article.auto_published",
      entityType: "article",
      entityId: String(item.id),
      details: { slug: item.slug, title: item.title },
    });
  }

  invalidateNewsroomCache(tagsToInvalidate, pathsToInvalidate);
  return published;
}

export function startFeedUpdates() {
  if (runtime.newsroomTimer) return;
  const check = () => {
    void publishDueScheduledArticles().catch((error) =>
      console.error("Scheduled publish check failed", error instanceof Error ? error.message : error)
    );
    void ensureFreshOpenData().catch((error) =>
      console.error("Newsroom refresh failed", error instanceof Error ? error.message : error)
    );
  };
  runtime.newsroomTimer = setInterval(check, 60_000);
  runtime.newsroomTimer.unref();
  check();
}
