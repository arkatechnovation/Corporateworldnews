import { and, eq, lte, isNotNull } from "drizzle-orm";
import { db, articles, categories, adminAuditLogs } from "@/db";
import { CACHE_TAGS, invalidateNewsroomCache } from "./cache";
import { ensureFreshOpenData } from "./open-data";

const runtime = globalThis as typeof globalThis & { newsroomTimer?: NodeJS.Timeout };

export async function publishDueScheduledArticles(): Promise<number> {
  const now = new Date();
  const due = await db
    .select({
      id: articles.id,
      slug: articles.slug,
      title: articles.title,
      categoryId: articles.categoryId,
    })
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

  for (const item of due) {
    await db
      .update(articles)
      .set({
        status: "published",
        publishedAt: now,
        scheduledFor: null,
        updatedAt: now,
      })
      .where(eq(articles.id, item.id));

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
  return due.length;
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
