import type { SourcePolicyRecord } from "../compliance";
import { safeFetch } from "../security";
import type { DiscoveredCandidate, FetchedContent } from "../types";
import type { ConnectivityResult, SourceConnector } from "./base";

const DEFAULT_GDELT_QUERIES = [
  "(India economy OR RBI OR SEBI OR Indian stock market OR corporate India) sourcelang:eng",
  "(global economy OR central bank OR inflation OR supply chain OR mergers acquisitions) sourcelang:eng",
  "(India startups OR semiconductor OR manufacturing OR renewable energy OR trade) sourcelang:eng",
];

interface GdeltArticle {
  url: string;
  title: string;
  seendate?: string;
  socialimage?: string;
  domain?: string;
  language?: string;
  sourcecountry?: string;
}

function parseGdeltDate(raw?: string): Date {
  if (!raw) return new Date();
  // Format: YYYYMMDDTHHMMSSZ
  const m = raw.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
  if (m) {
    const d = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

export function normalizeGdeltArticles(articles: GdeltArticle[], maxItems: number): DiscoveredCandidate[] {
  const seen = new Set<string>();
  const out: DiscoveredCandidate[] = [];

  for (const item of articles) {
    const url = item.url?.trim();
    const title = item.title?.replace(/\s+/g, " ").trim();
    if (!url || !title || !/^https?:\/\//i.test(url)) continue;
    if (seen.has(url)) continue;
    seen.add(url);

    const lang = (item.language || "English").toLowerCase();
    if (lang !== "english" && lang !== "en") continue;

    out.push({
      externalId: `gdelt:${url}`,
      canonicalUrl: url,
      headline: title,
      summary: `Discovered via The GDELT Project (${item.domain || "global wire"}, ${item.sourcecountry || "International"}).`,
      publishedAt: parseGdeltDate(item.seendate),
      imageUrl: null, // Never auto-copy third-party article images from GDELT socialimage
      language: "en",
      categoryHint: /india|nifty|sensex|rbi|sebi|rupee/i.test(title) ? "markets" : "global",
      rawPayload: {
        publisherDomain: item.domain || null,
        sourceCountry: item.sourcecountry || null,
        gdeltSeenDate: item.seendate || null,
        dataset: "GDELT Doc 2.0",
      },
    });

    if (out.length >= maxItems) break;
  }

  return out;
}

export const gdeltConnector: SourceConnector = {
  sourceType: "gdelt_api",

  validateConfig(source: SourcePolicyRecord) {
    const errors: string[] = [];
    if (!source.apiEndpoint) errors.push("Missing GDELT API endpoint.");
    return { ok: errors.length === 0, errors };
  },

  async testConnectivity(source: SourcePolicyRecord): Promise<ConnectivityResult> {
    const start = Date.now();
    const base = source.apiEndpoint || "https://api.gdeltproject.org/api/v2/doc/doc";
    const url = `${base}?query=${encodeURIComponent("India economy")}&mode=ArtList&maxrecords=3&format=json`;
    const res = await safeFetch(url, {
      timeoutMs: source.requestTimeoutMs || 20_000,
      maxBytes: 1024 * 1024,
      allowedDomains: ["api.gdeltproject.org"],
    });
    return {
      ok: res.ok,
      status: res.ok ? res.status : res.status,
      latencyMs: Date.now() - start,
      message: res.ok ? `GDELT Doc 2.0 reachable (${res.status})` : res.reason,
    };
  },

  async discover(source: SourcePolicyRecord, maxItems: number): Promise<DiscoveredCandidate[]> {
    const base = source.apiEndpoint || "https://api.gdeltproject.org/api/v2/doc/doc";
    const perQuery = Math.max(10, Math.min(50, Math.ceil(maxItems / DEFAULT_GDELT_QUERIES.length)));
    const all: GdeltArticle[] = [];

    for (const query of DEFAULT_GDELT_QUERIES) {
      const url = `${base}?query=${encodeURIComponent(query)}&mode=ArtList&maxrecords=${perQuery}&sort=DateDesc&format=json`;
      const res = await safeFetch(url, {
        timeoutMs: source.requestTimeoutMs || 20_000,
        maxBytes: 2 * 1024 * 1024,
        allowedDomains: ["api.gdeltproject.org"],
      });
      if (!res.ok) continue;
      try {
        const json = JSON.parse(res.body) as { articles?: GdeltArticle[] };
        if (Array.isArray(json.articles)) all.push(...json.articles);
      } catch {
        // skip malformed query response
      }
    }

    return normalizeGdeltArticles(all, maxItems);
  },

  async fetchContent(_source: SourcePolicyRecord, candidate: DiscoveredCandidate): Promise<FetchedContent> {
    // IMPORTANT: GDELT open-data terms do NOT grant republication rights over third-party publisher articles.
    // Never scrape or fetch full third-party article bodies from Mint, Reuters, Bloomberg, etc.
    // Return only permitted GDELT metadata so the Original Reporting Engine can cluster & verify facts safely.
    const domain = String(candidate.rawPayload?.publisherDomain || "external publisher");
    const country = String(candidate.rawPayload?.sourceCountry || "Global");
    return {
      headline: candidate.headline,
      paragraphs: [
        candidate.summary || `Event tracked via The GDELT Project (${domain}, ${country}).`,
      ],
      publishedAt: candidate.publishedAt ?? new Date(),
      issuingDepartment: "The GDELT Project (Global Event Discovery)",
      authorName: "Corporateworldnews Automated Desk",
      references: [candidate.canonicalUrl],
    };
  },
};
