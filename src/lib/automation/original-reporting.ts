import crypto from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db, eventClusters } from "@/db";
import type { FetchedContent } from "./types";

function extractKeyEntities(headline: string): string[] {
  return headline
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !["with", "from", "that", "this", "have", "will", "amid", "over", "into", "india", "says", "report"].includes(w))
    .slice(0, 6)
    .sort();
}

export async function assignEventCluster(params: {
  headline: string;
  topic: string;
  categorySlug: string;
}): Promise<{ clusterId: number; sourceCount: number }> {
  const entities = extractKeyEntities(params.headline);
  const keyBase = entities.length ? entities.join("-") : params.headline.slice(0, 60).toLowerCase();
  const clusterKey = crypto.createHash("sha256").update(keyBase).digest("hex").slice(0, 32);

  const [existing] = await db
    .select()
    .from(eventClusters)
    .where(eq(eventClusters.clusterKey, clusterKey))
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(eventClusters)
      .set({
        sourceCount: sql`${eventClusters.sourceCount} + 1`,
        lastSeenAt: new Date(),
      })
      .where(eq(eventClusters.id, existing.id))
      .returning({ id: eventClusters.id, sourceCount: eventClusters.sourceCount });
    return { clusterId: updated.id, sourceCount: updated.sourceCount };
  }

  const [created] = await db
    .insert(eventClusters)
    .values({
      clusterKey,
      topic: params.topic,
      title: params.headline,
      summary: "",
      primaryCategorySlug: params.categorySlug,
      sourceCount: 1,
      articleCount: 0,
    })
    .returning({ id: eventClusters.id, sourceCount: eventClusters.sourceCount });

  return { clusterId: created.id, sourceCount: created.sourceCount };
}

export async function buildCorroboratedGdeltReport(): Promise<{ sufficient: boolean; content?: FetchedContent; reason?: string }> {
  return { sufficient: false, reason: "GDELT supplies discovery metadata only. Independent primary factual evidence is unavailable." };
}
