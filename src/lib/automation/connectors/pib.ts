import Parser from "rss-parser";
import { load } from "cheerio";
import type { SourcePolicyRecord } from "../compliance";
import { safeFetch, sanitizeUntrustedHtml } from "../security";
import type { DiscoveredCandidate, FetchedContent } from "../types";
import type { ConnectivityResult, SourceConnector } from "./base";

export const PIB_PRIMARY_FEED = "https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3&reg=3";
export const PIB_ALTERNATIVE_FEEDS = [
  "https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3&reg=48",
  "https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=1&reg=1",
];

const DEVANAGARI_RE = /[\u0900-\u097F]/;

const BUSINESS_KEYWORDS = [
  "finance",
  "commerce",
  "corporate",
  "csr",
  "msme",
  "electronics",
  "heavy industries",
  "power",
  "petroleum",
  "railways",
  "road transport",
  "statistics",
  "labour",
  "employment",
  "economic",
  "economy",
  "budget",
  "investment",
  "trade",
  "industry",
  "industrial",
  "rbi",
  "sebi",
  "tax",
  "gst",
  "niti",
  "cabinet",
  "telecom",
  "steel",
  "coal",
  "aviation",
  "shipping",
  "ports",
  "textiles",
  "pharmaceuticals",
  "chemicals",
  "renewable energy",
  "consumer affairs",
  "gdp",
  "inflation",
  "export",
  "import",
  "banking",
  "market",
  "startup",
  "semiconductor",
  "manufacturing",
  "infrastructure",
  "mou",
  "digital",
  "fintech",
];

const MONTHS: Record<string, number> = {
  JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5,
  JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11,
};

const rssParser = new Parser({
  timeout: 20_000,
  customFields: {
    item: [["description", "description"]],
  },
});

export function isPibEnglishFeedUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    const lang = (u.searchParams.get("Lang") ?? u.searchParams.get("lang") ?? "").trim();
    const reg = (u.searchParams.get("reg") ?? u.searchParams.get("Regid") ?? "").trim();
    if (lang && lang !== "1") return false;
    if (!reg) return false; // URLs without explicit reg parameter can redirect to Hindi
    return lang === "1";
  } catch {
    return false;
  }
}

export function extractValidPibPrid(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (!/^([a-z0-9-]+\.)?pib\.gov\.in$/i.test(u.hostname)) return null;
    const prid = (u.searchParams.get("PRID") ?? u.searchParams.get("prid") ?? "").trim();
    return /^\d{4,12}$/.test(prid) ? prid : null;
  } catch {
    return null;
  }
}

export function isPibBusinessRelevant(title: string, summary: string, ministry?: string | null): boolean {
  const combined = `${title} ${summary} ${ministry || ""}`.toLowerCase();
  return BUSINESS_KEYWORDS.some((kw) => combined.includes(kw));
}

/**
 * Parses PIB IST timestamps like "Posted On: 07 DEC 2026 6:06PM by PIB Delhi".
 * Returns null if no valid timestamp is found (never fabricates a date).
 */
export function parsePibPostedOnTimestamp(text: string): Date | null {
  const m = text.match(/Posted\s*On:\s*(\d{1,2})\s+([A-Z]{3,9})\s+(\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return null;
  const day = Number(m[1]);
  const monthIdx = MONTHS[m[2].slice(0, 3).toUpperCase()];
  const year = Number(m[3]);
  let hour = Number(m[4]);
  const minute = Number(m[5]);
  const ampm = m[6].toUpperCase();
  if (monthIdx === undefined || Number.isNaN(day) || Number.isNaN(year)) return null;
  if (ampm === "PM" && hour < 12) hour += 12;
  if (ampm === "AM" && hour === 12) hour = 0;
  // Convert IST (+05:30) to UTC timestamp
  const utcMs = Date.UTC(year, monthIdx, day, hour, minute, 0) - (5 * 60 + 30) * 60 * 1000;
  const d = new Date(utcMs);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function extractPibArticleFromHtml(
  html: string,
  fallbackTitle: string,
  fallbackDate: Date | null
): FetchedContent {
  const cleanHtml = sanitizeUntrustedHtml(html);
  const $ = load(cleanHtml);

  // Remove non-content chrome
  $("nav, header, footer, script, style, aside, .social-share, .breadcrumb, .menu, .advertisement, iframe").remove();

  const fullBodyText = $("body").text().replace(/\s+/g, " ");
  const parsedPostedAt = parsePibPostedOnTimestamp(fullBodyText);
  const actualPublishedAt = parsedPostedAt ?? fallbackDate;
  if (!actualPublishedAt || Number.isNaN(actualPublishedAt.getTime())) {
    throw new Error("Missing official PIB publication timestamp.");
  }

  const ministry =
    $(".MinistryNameSubhead, #MinistryName, .ministry-name").first().text().replace(/\s+/g, " ").trim() ||
    $("h3, h4").filter((_, el) => /ministry of|cabinet|prime minister/i.test($(el).text())).first().text().replace(/\s+/g, " ").trim() ||
    null;

  const title =
    $("#Titleh1, .innner-page-main-about-us-content-right-part h2, h1, h2").first().text().replace(/\s+/g, " ").trim() ||
    fallbackTitle;

  const container =
    $(".innner-page-main-about-us-content-right-part, #PdfDiv, .release-body, article, main").first();
  const root = container;

  const paragraphs: string[] = [];
  root.find("p, div.ReleaseLang > div").each((_, el) => {
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (
      text.length >= 25 &&
      !/^(release id|posted on|follow us|copyright|print|share|home\s*>|ministry of)/i.test(text) &&
      !paragraphs.includes(text)
    ) {
      paragraphs.push(text);
    }
  });

  const lists: string[][] = [];
  root.find("ul, ol").each((_, el) => {
    const items = $(el)
      .find("li")
      .map((__, li) => $(li).text().replace(/\s+/g, " ").trim())
      .get()
      .filter((t) => t.length > 5);
    if (items.length >= 2) lists.push(items);
  });

  const tables: Array<{ headers: string[]; rows: string[][] }> = [];
  root.find("table").each((_, tbl) => {
    const rows: string[][] = [];
    let headers: string[] = [];
    $(tbl)
      .find("tr")
      .each((rowIdx, tr) => {
        const cells = $(tr)
          .find("th, td")
          .map((__, td) => $(td).text().replace(/\s+/g, " ").trim())
          .get();
        if (!cells.length) return;
        if (rowIdx === 0 && $(tr).find("th").length > 0) {
          headers = cells;
        } else {
          rows.push(cells);
        }
      });
    if (rows.length > 0) tables.push({ headers, rows });
  });

  return {
    headline: title,
    subheadline: ministry,
    paragraphs,
    lists,
    tables,
    publishedAt: actualPublishedAt,
    issuingDepartment: ministry || "Press Information Bureau, Government of India",
    authorName: "Press Information Bureau (PIB)",
    imageUrl: null, // Do not auto-copy embedded PIB photos without per-image rights verification
    references: [],
    rawHtmlLength: html.length,
  };
}

export const pibConnector: SourceConnector = {
  sourceType: "pib_rss",

  validateConfig(source: SourcePolicyRecord) {
    const errors: string[] = [];
    const url = source.feedUrl || PIB_PRIMARY_FEED;
    if (!isPibEnglishFeedUrl(url)) {
      errors.push("PIB feedUrl must explicitly specify Lang=1 and reg parameter.");
    }
    return { ok: errors.length === 0, errors };
  },

  async testConnectivity(source: SourcePolicyRecord): Promise<ConnectivityResult> {
    const start = Date.now();
    const url = source.feedUrl && isPibEnglishFeedUrl(source.feedUrl) ? source.feedUrl : PIB_PRIMARY_FEED;
    const res = await safeFetch(url, {
      timeoutMs: source.requestTimeoutMs || 20_000,
      maxBytes: 2 * 1024 * 1024,
      allowedDomains: ["pib.gov.in"],
      useDefaultUserAgent: true,
    });
    if (res.ok && !isPibEnglishFeedUrl(res.finalUrl)) {
      return {
        ok: false,
        status: res.status,
        latencyMs: Date.now() - start,
        message: `Unexpected language redirect to ${res.finalUrl}`,
      };
    }
    return {
      ok: res.ok,
      status: res.ok ? res.status : res.status,
      latencyMs: Date.now() - start,
      message: res.ok ? `Connected (${res.status}), ${res.body.length} bytes` : res.reason,
    };
  },

  async discover(source: SourcePolicyRecord, maxItems: number): Promise<DiscoveredCandidate[]> {
    const configured = source.feedUrl && isPibEnglishFeedUrl(source.feedUrl) ? source.feedUrl : PIB_PRIMARY_FEED;
    const feedCandidates = Array.from(new Set([configured, PIB_PRIMARY_FEED, ...PIB_ALTERNATIVE_FEEDS]));

    let parsed: Awaited<ReturnType<typeof rssParser.parseString>> | null = null;
    let lastError = "Unable to fetch PIB English RSS feed.";

    for (const feedUrl of feedCandidates) {
      const res = await safeFetch(feedUrl, {
        timeoutMs: source.requestTimeoutMs || 20_000,
        maxBytes: 3 * 1024 * 1024,
        allowedDomains: ["pib.gov.in"],
        useDefaultUserAgent: true,
      });
      if (!res.ok) {
        lastError = `PIB RSS fetch failed (${feedUrl}): ${res.reason}`;
        continue;
      }
      if (!isPibEnglishFeedUrl(res.finalUrl)) {
        lastError = `Rejected unexpected PIB language redirect: ${res.finalUrl}`;
        continue;
      }
      const feed = await rssParser.parseString(res.body);
      const feedLang = ((feed as { language?: string }).language || "").toLowerCase();
      if (feedLang && !feedLang.startsWith("en")) {
        lastError = `Rejected non-English PIB RSS language: ${feedLang}`;
        continue;
      }
      if (DEVANAGARI_RE.test(feed.title || "")) {
        lastError = "Rejected PIB RSS feed containing Hindi/Devanagari characters.";
        continue;
      }
      parsed = feed;
      break;
    }

    if (!parsed) {
      throw new Error(lastError);
    }

    const candidates: DiscoveredCandidate[] = [];
    for (const item of parsed.items) {
      const title = (item.title || "").replace(/\s+/g, " ").trim();
      const rawLink = (item.link || "").trim();
      if (!title || !rawLink || DEVANAGARI_RE.test(title)) continue;

      const prid = extractValidPibPrid(rawLink);
      if (!prid) continue;

      const summary = (item.contentSnippet || item.content || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (DEVANAGARI_RE.test(summary)) continue;

      if (!isPibBusinessRelevant(title, summary)) continue;

      const rawDateStr = item.isoDate || item.pubDate;
      const parsedRssDate = rawDateStr ? new Date(rawDateStr) : null;
      const validRssDate = parsedRssDate && !Number.isNaN(parsedRssDate.getTime()) ? parsedRssDate : null;

      // Enforce English query parameters on the release page URL to avoid language redirects.
      const canonicalUrl = `https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=${prid}&reg=3&lang=1`;

      candidates.push({
        externalId: `pib:${prid}`,
        canonicalUrl,
        headline: title,
        summary,
        publishedAt: validRssDate,
        language: "en",
        categoryHint: "economy",
        rawPayload: { prid, guid: item.guid || null, rawLink },
      });

      if (candidates.length >= maxItems) break;
    }

    return candidates;
  },

  async fetchContent(source: SourcePolicyRecord, candidate: DiscoveredCandidate): Promise<FetchedContent> {
    if (source.automatedAccessStatus !== "ALLOWED") {
      throw new Error("Automated access is not permitted for PIB source configuration.");
    }

    const prid = extractValidPibPrid(candidate.canonicalUrl);
    if (!prid) {
      throw new Error("Invalid or missing PIB PRID.");
    }

    const res = await safeFetch(candidate.canonicalUrl, {
      timeoutMs: source.requestTimeoutMs || 20_000,
      maxBytes: 3 * 1024 * 1024,
      allowedDomains: ["pib.gov.in"],
      useDefaultUserAgent: true,
    });

    if (!res.ok) {
      throw new Error(`PIB article fetch failed: ${res.reason}`);
    }

    const finalUrlObj = new URL(res.finalUrl);
    const finalLang = finalUrlObj.searchParams.get("lang") ?? finalUrlObj.searchParams.get("Lang");
    if (finalLang && finalLang !== "1") {
      throw new Error(`Rejected unexpected PIB article language redirect (lang=${finalLang}).`);
    }

    const extracted = extractPibArticleFromHtml(res.body, candidate.headline, candidate.publishedAt);
    if (
      !/\/PressRelease(?:Page|IframePage)\.aspx$/i.test(finalUrlObj.pathname) ||
      !extracted.paragraphs.length ||
      DEVANAGARI_RE.test(extracted.headline) ||
      /\u00a9|copyright|courtesy of|reproduced with permission/i.test(extracted.paragraphs.join(" "))
    ) {
      throw new Error("Article permission or language check failed for this PIB release.");
    }

    return { ...extracted, rightsEvidence: candidate.canonicalUrl };
  },
};
