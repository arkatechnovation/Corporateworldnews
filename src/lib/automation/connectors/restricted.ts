import Parser from "rss-parser";
import { evaluateSourceCompliance, type SourcePolicyRecord } from "../compliance";
import { safeFetch } from "../security";
import type { DiscoveredCandidate, FetchedContent, PublishingMode } from "../types";
import type { ConnectivityResult, SourceConnector } from "./base";

const rssParser = new Parser({ timeout: 15_000 });

/**
 * Shared adapter for conditional, restricted, and discovery-only sources
 * (RBI, SEBI, Ministry of Finance, Ministry of Commerce, Corporate IR, Mint/Hindu/BBC discovery).
 * Strictly obeys evaluateSourceCompliance() and NEVER scrapes unauthorized full content.
 */
export function createPolicyGatedRssConnector(sourceType: string): SourceConnector {
  return {
    sourceType,

    validateConfig(source: SourcePolicyRecord) {
      const errors: string[] = [];
      if (!source.feedUrl && !source.apiEndpoint) {
        errors.push(`No feedUrl or apiEndpoint configured for ${source.name}.`);
      }
      return { ok: errors.length === 0, errors };
    },

    async testConnectivity(source: SourcePolicyRecord): Promise<ConnectivityResult> {
      const start = Date.now();
      const target = source.feedUrl || source.apiEndpoint || source.website;
      const res = await safeFetch(target, {
        timeoutMs: source.requestTimeoutMs || 15_000,
        maxBytes: 1024 * 1024,
      });
      return {
        ok: res.ok,
        status: res.ok ? res.status : res.status,
        latencyMs: Date.now() - start,
        message: res.ok ? `Reachable (${res.status})` : res.reason,
      };
    },

    async discover(source: SourcePolicyRecord, maxItems: number): Promise<DiscoveredCandidate[]> {
      const compliance = evaluateSourceCompliance(source, source.publishingMode as PublishingMode);
      if (!source.isEnabled) {
        return [];
      }
      if (!source.feedUrl) return [];

      const res = await safeFetch(source.feedUrl, {
        timeoutMs: source.requestTimeoutMs || 15_000,
        maxBytes: 2 * 1024 * 1024,
      });
      if (!res.ok) {
        throw new Error(`${source.name} RSS fetch failed: ${res.reason}`);
      }

      const parsed = await rssParser.parseString(res.body);
      const out: DiscoveredCandidate[] = [];
      for (const item of parsed.items.slice(0, maxItems)) {
        const title = (item.title || "").replace(/\s+/g, " ").trim();
        const link = (item.link || "").trim();
        if (!title || !link || !/^https?:\/\//i.test(link)) continue;
        const summary = (item.contentSnippet || item.content || "")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 400);
        const pubDate = item.isoDate || item.pubDate ? new Date(item.isoDate || item.pubDate!) : new Date();
        out.push({
          externalId: `${source.slug}:${link}`,
          canonicalUrl: link,
          headline: title,
          summary,
          publishedAt: Number.isNaN(pubDate.getTime()) ? new Date() : pubDate,
          language: "en",
          rawPayload: { complianceAllowed: compliance.allowed, mode: compliance.effectiveMode },
        });
      }
      return out;
    },

    async fetchContent(source: SourcePolicyRecord, candidate: DiscoveredCandidate): Promise<FetchedContent> {
      // Never scrape full content for restricted/conditional/discovery sources without verified rights.
      return {
        headline: candidate.headline,
        paragraphs: [
          candidate.summary || `Official reference from ${source.name}.`,
        ],
        publishedAt: candidate.publishedAt ?? new Date(),
        issuingDepartment: source.name,
        authorName: source.name,
        references: [candidate.canonicalUrl],
      };
    },
  };
}
