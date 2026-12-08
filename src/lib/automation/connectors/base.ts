import { load } from "cheerio";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db, newsSources, sourcePolicySnapshots } from "@/db";
import type { SourcePolicyRecord } from "../compliance";
import { safeFetch } from "../security";
import type { DiscoveredCandidate, FetchedContent } from "../types";

export interface ConnectivityResult {
  ok: boolean;
  status?: number;
  latencyMs: number;
  message: string;
}

export interface SourceConnector {
  readonly sourceType: string;
  validateConfig(source: SourcePolicyRecord): { ok: boolean; errors: string[] };
  testConnectivity(source: SourcePolicyRecord): Promise<ConnectivityResult>;
  discover(source: SourcePolicyRecord, maxItems: number): Promise<DiscoveredCandidate[]>;
  fetchContent(source: SourcePolicyRecord, candidate: DiscoveredCandidate): Promise<FetchedContent>;
}

export async function monitorSourcePolicy(source: SourcePolicyRecord): Promise<{
  checked: boolean;
  changed: boolean;
  status?: number;
  notes: string;
}> {
  if (!source.copyrightPolicyUrl) {
    return { checked: false, changed: false, notes: "No copyrightPolicyUrl configured." };
  }

  const res = await safeFetch(source.copyrightPolicyUrl, {
    timeoutMs: source.requestTimeoutMs || 20_000,
    maxBytes: 2 * 1024 * 1024,
    useDefaultUserAgent: source.copyrightPolicyUrl.includes("pib.gov.in"),
  }).catch(() => ({ ok: false as const, reason: "Policy request failed.", status: undefined }));

  if (!res.ok) {
    await db.insert(sourcePolicySnapshots).values({
      sourceId: source.id,
      policyUrl: source.copyrightPolicyUrl,
      httpStatus: res.status ?? null,
      contentHash: null,
      snippet: null,
      changed: false,
      notes: `Policy check failed: ${res.reason}`,
    });
    await db.update(newsSources).set({ policyVerifiedAt: null, policyVerificationNotes: "Policy request failed; publication suspended." }).where(eq(newsSources.id, source.id));
    return { checked: true, changed: false, status: res.status, notes: res.reason };
  }

  const policyText = source.slug === "pib-india"
    ? load(res.body)(".content-area p").text() : res.body;
  const normalized = policyText.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const hash = crypto.createHash("sha256").update(normalized).digest("hex");
  const changed = Boolean(source.policyContentHash && source.policyContentHash !== hash);

  await db.insert(sourcePolicySnapshots).values({
    sourceId: source.id,
    policyUrl: source.copyrightPolicyUrl,
    httpStatus: res.status,
    contentHash: hash,
    snippet: normalized.slice(0, 600),
    changed,
    notes: changed ? "Material policy text change detected; review required." : source.policyContentHash ? "Policy unchanged." : "First snapshot requires permission review.",
  });

  await db
    .update(newsSources)
    .set({
      policyVerifiedAt: source.policyContentHash === hash && source.permissionStatus !== "UNKNOWN" ? new Date() : null,
      policyContentHash: hash,
      ...(changed || !source.policyContentHash
        ? {
            permissionStatus: "UNKNOWN",
            autoPublishEnabled: false,
            policyVerificationNotes: "Policy content changed; paused for manual review.",
          }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(newsSources.id, source.id));

  return {
    checked: true,
    changed,
    status: res.status,
    notes: changed ? "Policy content changed; auto-publish paused." : source.policyContentHash ? "Policy unchanged." : "Initial snapshot awaiting permission review.",
  };
}
