import { desc, inArray, sql } from "drizzle-orm";
import { db, discoveredItems, workerHeartbeats } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.execute(sql`select 1`);
    const [queueRow] = await db
      .select({ pending: sql<number>`count(*)::int` })
      .from(discoveredItems)
      .where(inArray(discoveredItems.stage, ["DISCOVERED", "RETRY_PENDING", "FETCHING", "PROCESSING"]));

    const [latestWorker] = await db
      .select({
        workerId: workerHeartbeats.workerId,
        status: workerHeartbeats.status,
        activeJobs: workerHeartbeats.activeJobs,
        lastHeartbeatAt: workerHeartbeats.lastHeartbeatAt,
      })
      .from(workerHeartbeats)
      .orderBy(desc(workerHeartbeats.lastHeartbeatAt))
      .limit(1);

    const mem = process.memoryUsage();
    return Response.json({
      ok: true,
      db: "connected",
      queueBacklog: queueRow?.pending ?? 0,
      worker: latestWorker ?? null,
      memoryMb: Math.round(mem.rss / 1024 / 1024),
    });
  } catch {
    return Response.json({ ok: false, db: "error" }, { status: 500 });
  }
}
