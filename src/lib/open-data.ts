import Parser from "rss-parser";
import * as cheerio from "cheerio";
import YahooFinance from "yahoo-finance2";
import { desc, eq, isNull, sql } from "drizzle-orm";
import {
  pool,
  db,
  marketInstruments,
  macroIndicators,
  newsWireItems,
  articles,
  categories,
  authors,
  adminAuditLogs,
} from "@/db";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";
import { buildEditorialDoc, estimateReadTime, extractPlainText } from "@/lib/tiptap";
import { slugify } from "@/lib/utils";
import type { SparklinePoint } from "@/lib/types";

const yf = new YahooFinance({ suppressNotices: ["yahooSurvey"] });

const rssParser = new Parser({
  timeout: 7000,
  headers: {
    "User-Agent": "CorporateWorldNews/2.0 (+https://corporateworldnews.com)",
    Accept: "application/rss+xml, application/xml, text/xml, */*",
  },
  customFields: {
    item: [
      ["media:content", "mediaContent"],
      ["media:thumbnail", "mediaThumbnail"],
    ],
  },
});

function formatMarketPrice(symbol: string, value: number): string {
  if (symbol === "CRUDEOIL" || symbol === "GOLD") {
    return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (symbol === "USDINR") {
    return value.toFixed(2);
  }
  return value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatPct(pct: number): string {
  const sign = pct >= 0 ? "+" : "−";
  return `${sign}${Math.abs(pct).toFixed(2)}%`;
}

function dedupeSortPoints(
  raw: Array<{ date?: Date | null; close?: number | null }>
): SparklinePoint[] {
  const byDay = new Map<string, number>();
  for (const row of raw) {
    if (!row.date || typeof row.close !== "number" || !Number.isFinite(row.close)) continue;
    const day = new Date(row.date).toISOString().slice(0, 10);
    byDay.set(day, Number(row.close.toFixed(2)));
  }
  return Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, value]) => ({ time, value }));
}

export async function syncLiveMarketInstruments(options?: { force?: boolean }) {
  const rows = await db.select().from(marketInstruments);
  const targets = rows.filter(
    (r) => Boolean(r.yahooTicker) && (options?.force || !r.manualOverride)
  );

  const benchmarks = [
    { symbol: "NIFTY50", name: "NIFTY 50", ticker: "^NSEI" },
    { symbol: "SENSEX", name: "SENSEX", ticker: "^BSESN" },
    { symbol: "BANKNIFTY", name: "BANK NIFTY", ticker: "^NSEBANK" },
    { symbol: "SP500", name: "S&P 500", ticker: "^GSPC" },
    { symbol: "FTSE100", name: "FTSE 100", ticker: "^FTSE" },
    { symbol: "NIKKEI225", name: "Nikkei 225", ticker: "^N225" },
    { symbol: "HANGSENG", name: "Hang Seng", ticker: "^HSI" },
  ];
  const missing = benchmarks.filter(b => !rows.some(row => row.symbol === b.symbol));

  const uniqueTickers = Array.from(
    new Set([...targets.map(r => r.yahooTicker!), ...missing.map(b => b.ticker)])
  );

  const periodStart = new Date(Date.now() - 35 * 86400 * 1000);
  const quoteMap = new Map<
    string,
    { price: number; pct: number; abs: number; points: SparklinePoint[] }
  >();

  await Promise.allSettled(
    uniqueTickers.map(async (ticker) => {
      const [quoteRes, chartRes] = await Promise.allSettled([
        yf.quote(ticker),
        yf.chart(ticker, { period1: periodStart, interval: "1d" }),
      ]);
      const q = quoteRes.status === "fulfilled" ? quoteRes.value : null;
      const c = chartRes.status === "fulfilled" ? chartRes.value : null;
      if (!q || typeof q.regularMarketPrice !== "number" || typeof q.regularMarketChangePercent !== "number" || typeof q.regularMarketChange !== "number") return;

      const points = dedupeSortPoints(c?.quotes ?? []);
      quoteMap.set(ticker, {
        price: q.regularMarketPrice,
        pct: q.regularMarketChangePercent,
        abs: q.regularMarketChange,
        points,
      });
    })
  );

  let updated = 0;
  const now = new Date();

  for (const benchmark of missing) {
    const quote = quoteMap.get(benchmark.ticker);
    if (!quote) continue;
    const created = await db.insert(marketInstruments).values({
      symbol: benchmark.symbol, name: benchmark.name, group: "index",
      yahooTicker: benchmark.ticker, price: formatMarketPrice(benchmark.symbol, quote.price),
      numericPrice: quote.price, changePct: formatPct(quote.pct), isUp: quote.pct >= 0,
      changeAbs: quote.abs.toFixed(2), sparklinePoints: quote.points,
      displayOrder: 100 + benchmarks.indexOf(benchmark), source: "auto",
    }).onConflictDoNothing({ target: marketInstruments.symbol }).returning({ id: marketInstruments.id });
    updated += created.length;
  }

  for (const row of targets) {
    const live = row.yahooTicker ? quoteMap.get(row.yahooTicker) : undefined;
    if (!live) continue;

    const nextPrice = formatMarketPrice(row.symbol, live.price);
    const nextPct = formatPct(live.pct);
    const nextAbs = `${live.abs >= 0 ? "+" : "−"}${Math.abs(live.abs).toFixed(2)}`;
    const nextPoints = live.points.length || row.source === "seed" ? live.points : row.sparklinePoints;

    const prevLast = row.sparklinePoints?.[row.sparklinePoints.length - 1];
    const nextLast = nextPoints?.[nextPoints.length - 1];
    const pointsChanged =
      nextPoints.length !== (row.sparklinePoints?.length ?? 0) ||
      prevLast?.time !== nextLast?.time ||
      prevLast?.value !== nextLast?.value;

    if (
      nextPrice === row.price &&
      nextPct === row.changePct &&
      nextAbs === row.changeAbs &&
      !pointsChanged
    ) {
      continue;
    }

    await db
      .update(marketInstruments)
      .set({
        price: nextPrice,
        numericPrice: Number(live.price.toFixed(2)),
        changePct: nextPct,
        changeAbs: nextAbs,
        isUp: live.pct >= 0,
        ...(pointsChanged ? { sparklinePoints: nextPoints } : {}),
        source: "auto",
        updatedAt: now,
      })
      .where(eq(marketInstruments.id, row.id));
    updated += 1;
  }

  if (updated > 0) {
    invalidateNewsroomCache([CACHE_TAGS.markets, CACHE_TAGS.home], ["/", "/markets"]);
  }
  return { updated, total: targets.length + missing.length, syncedAt: now.toISOString() };
}

export async function getChartSeriesForSymbol(
  symbol: string,
  range: "1W" | "1M" | "6M" | "1Y" = "1M"
): Promise<SparklinePoint[]> {
  const [row] = await db
    .select()
    .from(marketInstruments)
    .where(eq(marketInstruments.symbol, symbol.toUpperCase()))
    .limit(1);

  if (row?.source === "seed") return [];
  if (!row?.yahooTicker) {
    return Array.isArray(row?.sparklinePoints) ? row.sparklinePoints : [];
  }

  const daysMap = { "1W": 10, "1M": 35, "6M": 185, "1Y": 370 };
  const start = new Date(Date.now() - daysMap[range] * 86400 * 1000);

  try {
    const res = await yf.chart(row.yahooTicker, {
      period1: start,
      interval: range === "1Y" ? "1wk" : "1d",
    });
    const pts = dedupeSortPoints(res?.quotes ?? []);
    if (pts.length) return pts;
  } catch {
    // fallback to cached DB sparkline
  }
  return Array.isArray(row.sparklinePoints) ? row.sparklinePoints : [];
}

export async function syncMacroEconomyIndicators() {
  const now = new Date();
  let updated = 0;

  const worldBankSpecs = [
    {
      code: "IN_GDP_GROWTH",
      label: "India GDP Growth (Annual %)",
      indicator: "NY.GDP.MKTP.KD.ZG",
      suffix: "%",
    },
    {
      code: "IN_CPI_INFLATION",
      label: "India CPI Inflation (Annual %)",
      indicator: "FP.CPI.TOTL.ZG",
      suffix: "%",
    },
    {
      code: "IN_EXPORTS_GDP",
      label: "Exports (% of GDP)",
      indicator: "NE.EXP.GNFS.ZS",
      suffix: "%",
    },
    {
      code: "IN_FDI_GDP",
      label: "FDI Net Inflows (% of GDP)",
      indicator: "BX.KLT.DINV.WD.GD.ZS",
      suffix: "%",
    },
  ];

  await Promise.allSettled(
    worldBankSpecs.map(async (spec) => {
      const url = `https://api.worldbank.org/v2/country/IND/indicator/${spec.indicator}?format=json&per_page=8`;
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return;
      const json = (await res.json()) as [unknown, Array<{ date: string; value: number | null }>] | null;
      const series = Array.isArray(json?.[1])
        ? json[1]
            .filter((d) => typeof d.value === "number" && Number.isFinite(d.value))
            .map((d) => ({ label: d.date, value: Number((d.value as number).toFixed(2)) }))
            .sort((a, b) => a.label.localeCompare(b.label))
        : [];
      const latest = series[series.length - 1];
      if (!latest) return;

      await db
        .insert(macroIndicators)
        .values({
          code: spec.code,
          label: spec.label,
          value: `${latest.value.toFixed(2)}${spec.suffix}`,
          period: `FY ${latest.label}`,
          source: "World Bank Open Data",
          history: series,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: macroIndicators.code,
          set: {
            label: spec.label,
            value: `${latest.value.toFixed(2)}${spec.suffix}`,
            period: `FY ${latest.label}`,
            source: "World Bank Open Data",
            history: series,
            updatedAt: now,
          },
        });
      updated += 1;
    })
  );

  // Frankfurter ECB Reference FX Rates (base INR -> inverted to INR per foreign unit)
  try {
    const fxRes = await fetch(
      "https://api.frankfurter.dev/v1/latest?base=INR&symbols=USD,EUR,GBP,JPY,SGD,AUD",
      { signal: AbortSignal.timeout(6000) }
    );
    if (fxRes.ok) {
      const fx = (await fxRes.json()) as { date: string; rates: Record<string, number> };
      const pairs = [
        { code: "FX_USD_INR", cur: "USD", label: "USD / INR (ECB Ref)", mult: 1 },
        { code: "FX_EUR_INR", cur: "EUR", label: "EUR / INR (ECB Ref)", mult: 1 },
        { code: "FX_GBP_INR", cur: "GBP", label: "GBP / INR (ECB Ref)", mult: 1 },
        { code: "FX_SGD_INR", cur: "SGD", label: "SGD / INR (ECB Ref)", mult: 1 },
      ];
      for (const p of pairs) {
        const rate = fx.rates?.[p.cur];
        if (!rate || rate <= 0) continue;
        const inrVal = (1 / rate) * p.mult;
        await db
          .insert(macroIndicators)
          .values({
            code: p.code,
            label: p.label,
            value: `₹${inrVal.toFixed(2)}`,
            period: fx.date,
            source: "Frankfurter / ECB",
            history: [],
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: macroIndicators.code,
            set: {
              value: `₹${inrVal.toFixed(2)}`,
              period: fx.date,
              source: "Frankfurter / ECB",
              updatedAt: now,
            },
          });
        updated += 1;
      }
    }
  } catch {
    // non-fatal
  }

  invalidateNewsroomCache([CACHE_TAGS.macro, CACHE_TAGS.home], ["/", "/markets", "/economy"]);
  return { updated, syncedAt: now.toISOString() };
}

function stripHtml(raw: string | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 340);
}

const RSS_FEEDS = [
  { source: "Mint Opinion", category: "Opinion", url: "https://www.livemint.com/rss/opinion" },
  { source: "BBC Technology", category: "Technology", url: "https://feeds.bbci.co.uk/news/technology/rss.xml" },
  { source: "Economic Times Startups", category: "Startups", url: "https://economictimes.indiatimes.com/small-biz/startups/rssfeeds/1199306944.cms" },
  { source: "Economic Times Industry", category: "Industries", url: "https://economictimes.indiatimes.com/industry/rssfeeds/13352306.cms" },
  { source: "BBC World", category: "World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { source: "BBC Business", category: "Global Markets", url: "https://feeds.bbci.co.uk/news/business/rss.xml" },
  { source: "Federal Reserve", category: "Monetary Policy", url: "https://www.federalreserve.gov/feeds/press_all.xml" },
  { source: "RBI Official", category: "Monetary Policy", url: "https://rbi.org.in/pressreleases_rss.xml" },
  { source: "Mint Markets", category: "Markets", url: "https://www.livemint.com/rss/markets" },
  { source: "Mint Companies", category: "Corporate", url: "https://www.livemint.com/rss/companies" },
  { source: "The Hindu Business", category: "Economy & Business", url: "https://www.thehindu.com/business/feeder/default.rss" },
  { source: "PIB India", category: "Government Policy", url: "https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3&reg=3" },
];

const FALLBACK_WIRE_IMAGE =
  "https://images.pexels.com/photos/38892300/pexels-photo-38892300.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100";

const SHORT_BOILERPLATE_PATTERNS = [
  /cookie/i,
  /subscribe/i,
  /sign in/i,
  /log in/i,
  /follow us/i,
  /whatsapp/i,
  /telegram/i,
  /newsletter/i,
  /advertisement/i,
  /read more:/i,
  /also read/i,
];

const PROMO_BOILERPLATE_PATTERNS = [
  /catch all the .* news/i,
  /download the .* app/i,
  /get daily market updates/i,
  /latest news updates on live\s*mint/i,
  /all rights reserved/i,
  /copyright\s*©/i,
  /^(also read|read more|read also|recommended)\b/i,
  /^disclaimer\s*:/i,
  /subscribe to .* (newsletter|mint|economic times)/i,
  /association with mint|at mint, (he|she) writes/i,
];

function normalizeText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isBoilerplate(text: string): boolean {
  if (PROMO_BOILERPLATE_PATTERNS.some((re) => re.test(text))) return true;
  if (text.length < 200 && SHORT_BOILERPLATE_PATTERNS.some((re) => re.test(text))) return true;
  return false;
}

export async function scrapeArticleDetails(
  url: string,
  options?: { timeoutMs?: number; maxParagraphs?: number }
): Promise<{ paragraphs: string[]; imageUrl: string | null }> {
  if (!url || !/^https?:\/\//i.test(url)) {
    return { paragraphs: [], imageUrl: null };
  }

  const timeoutMs = options?.timeoutMs ?? 5500;
  const maxParagraphs = options?.maxParagraphs ?? 12;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; CorporateWorldNews/2.0; +https://www.corporateworldnews.net)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-IN,en-US;q=0.9,en;q=0.8",
      },
      redirect: "follow",
    });

    if (!res.ok) return { paragraphs: [], imageUrl: null };
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return { paragraphs: [], imageUrl: null };
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    const ogImage =
      $('meta[property="og:image"]').attr("content")?.trim() ||
      $('meta[name="twitter:image"]').attr("content")?.trim() ||
      null;
    const imageUrl = ogImage && /^https?:\/\//i.test(ogImage) ? ogImage : null;

    $(
      "script, style, noscript, iframe, nav, footer, header, aside, form, button, svg, figure, figcaption, [aria-hidden='true'], .advertisement, .ad, .ads, .social-share, .share-bar, .related-articles, .comments, .author-bio, .authorBio, .author-info, .author-desc, .about-author, [class*='authorBio'], [class*='author-bio'], [class*='appDownload'], [class*='promo']"
    ).remove();

    const selectors = [
      "article p",
      '[itemprop="articleBody"] p',
      '[role="main"] p',
      "main p",
      ".story-content p",
      ".article-content p",
      ".post-content p",
      "p",
    ];

    let nodes = $();
    for (const sel of selectors) {
      const matched = $(sel);
      if (matched.length >= 2) {
        nodes = matched;
        break;
      }
      if (matched.length > nodes.length) {
        nodes = matched;
      }
    }

    const seen = new Set<string>();
    const paragraphs: string[] = [];
    let totalChars = 0;

    nodes.each((_, el) => {
      if (paragraphs.length >= maxParagraphs || totalChars >= 4500) return false;
      const rawText = $(el).text();
      const chunks = rawText
        .split(/(?:<br\s*\/?>\s*){2,}/i)
        .map((chunk) => normalizeText(chunk))
        .filter(Boolean);

      for (const text of chunks) {
        if (paragraphs.length >= maxParagraphs || totalChars >= 4500) break;
        if (text.length < 45) continue;
        if (isBoilerplate(text)) continue;

        const key = text.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);

        paragraphs.push(text);
        totalChars += text.length;
      }
    });

    return { paragraphs, imageUrl };
  } catch {
    return { paragraphs: [], imageUrl: null };
  } finally {
    clearTimeout(timer);
  }
}

export function buildWireParagraphs(summary: string, scrapedParagraphs: string[]): string[] {
  const cleanSummary = normalizeText(summary);
  if (!scrapedParagraphs.length) {
    return cleanSummary ? [cleanSummary] : [];
  }

  const firstLower = scrapedParagraphs[0].toLowerCase();
  const summaryPrefix = cleanSummary.slice(0, 60).toLowerCase();
  if (cleanSummary && summaryPrefix && !firstLower.includes(summaryPrefix)) {
    return [cleanSummary, ...scrapedParagraphs];
  }
  return scrapedParagraphs;
}

export async function autoPublishWireItems(limit = 50): Promise<{ published: number }> {
  const pending = await db
    .select()
    .from(newsWireItems)
    .where(isNull(newsWireItems.importedArticleId))
    .orderBy(desc(newsWireItems.publishedAt), desc(newsWireItems.id))
    .limit(limit);

  if (!pending.length) return { published: 0 };

  const [cats, auths] = await Promise.all([
    db.select().from(categories),
    db.select().from(authors),
  ]);
  const defaultAuthor = auths[0];
  if (!cats.length || !defaultAuthor) return { published: 0 };

  let published = 0;
  const now = new Date();
  const tagsToInvalidate = new Set<string>([CACHE_TAGS.articles, CACHE_TAGS.home, CACHE_TAGS.wire]);
  const pathsToInvalidate = new Set<string>(["/", "/latest", "/wire"]);

  for (const wire of pending) {
    const lowerCat = `${wire.category} ${wire.title}`.toLowerCase();
    const matchedCat =
      cats.find((c) => lowerCat.includes(c.slug)) ??
      cats.find((c) => (lowerCat.includes("market") || lowerCat.includes("rbi") || lowerCat.includes("nifty") || lowerCat.includes("sensex")) && c.slug === "markets") ??
      cats.find((c) => (lowerCat.includes("tech") || lowerCat.includes("ai") || lowerCat.includes("startup")) && c.slug === "technology") ??
      cats.find((c) => (lowerCat.includes("compan") || lowerCat.includes("industr") || lowerCat.includes("corporate")) && c.slug === "companies") ??
      cats.find((c) => c.slug === "economy") ??
      cats[0];

    const summary = (wire.summary || wire.title).trim();
    const scraped = await scrapeArticleDetails(wire.url, { timeoutMs: 5000, maxParagraphs: 12 });
    const paragraphs = buildWireParagraphs(summary, scraped.paragraphs);
    const doc = buildEditorialDoc({
      paragraphs: paragraphs.length ? paragraphs : [summary],
    });
    doc.content.push({
      type: "paragraph",
      content: [
        { type: "text", text: "Source: " },
        {
          type: "text",
          text: wire.source,
          marks: [{ type: "link", attrs: { href: wire.url, target: "_blank", rel: "noopener noreferrer" } }],
        },
        { type: "text", text: " (" },
        {
          type: "text",
          text: wire.url,
          marks: [{ type: "link", attrs: { href: wire.url, target: "_blank", rel: "noopener noreferrer" } }],
        },
        { type: "text", text: ")" },
      ],
    });
    const plainText = extractPlainText(doc);
    const baseSlug = slugify(wire.title).slice(0, 110) || `wire-${wire.id}`;
    const slug = `${baseSlug}-${wire.id}`;
    const pubAt = wire.publishedAt && !Number.isNaN(new Date(wire.publishedAt).getTime()) ? new Date(wire.publishedAt) : now;

    try {
      const [created] = await db
        .insert(articles)
        .values({
          slug,
          title: wire.title,
          summary,
          kicker: wire.source.toUpperCase().slice(0, 120),
          format: "news",
          categoryId: matchedCat.id,
          topic: wire.category || matchedCat.name,
          authorId: defaultAuthor.id,
          imageUrl: wire.imageUrl || scraped.imageUrl || FALLBACK_WIRE_IMAGE,
          imageAlt: wire.title,
          imageCredit: `Source: ${wire.source}`,
          contentBlocks: doc,
          keyTakeaways: [
            `Published via ${wire.source} wire feed.`,
          ],
          plainText,
          readTime: estimateReadTime(plainText || summary),
          status: "published",
          edition: "both",
          publishedAt: pubAt,
        })
        .onConflictDoNothing({ target: articles.slug })
        .returning({ id: articles.id, slug: articles.slug });

      if (!created) continue;

      await db
        .update(newsWireItems)
        .set({ importedArticleId: created.id })
        .where(eq(newsWireItems.id, wire.id));

      await db.insert(adminAuditLogs).values({
        staffUserId: null,
        staffName: "Wire Auto-Publisher",
        action: "wire.auto_published",
        entityType: "article",
        entityId: String(created.id),
        details: { wireId: wire.id, source: wire.source, slug: created.slug },
      });

      tagsToInvalidate.add(CACHE_TAGS.article(created.slug));
      tagsToInvalidate.add(CACHE_TAGS.category(matchedCat.slug));
      pathsToInvalidate.add(`/article/${created.slug}`);
      pathsToInvalidate.add(`/${matchedCat.slug}`);
      published += 1;
    } catch {
      // skip individual failing item without blocking the batch
    }
  }

  if (published > 0) {
    invalidateNewsroomCache(Array.from(tagsToInvalidate), Array.from(pathsToInvalidate));
  }
  return { published };
}

export async function syncOpenNewsWires() {
  let inserted = 0;
  const results = await Promise.allSettled(
    RSS_FEEDS.map(async (feedDef) => {
      const parsed = await rssParser.parseURL(feedDef.url);
      return { feedDef, items: parsed.items.slice(0, 10) };
    })
  );

  for (const res of results) {
    if (res.status !== "fulfilled") continue;
    const { feedDef, items } = res.value;
    for (const item of items) {
      const title = stripHtml(item.title);
      const link = item.link?.trim();
      if (!title || !link || !/^https?:\/\//i.test(link)) continue;

      const mediaObj = (item as unknown as { mediaContent?: { $?: { url?: string } }; mediaThumbnail?: { $?: { url?: string } } });
      const imageUrl =
        item.enclosure?.url ||
        mediaObj.mediaContent?.$?.url ||
        mediaObj.mediaThumbnail?.$?.url ||
        null;

      const pubDate = item.isoDate || item.pubDate ? new Date(item.isoDate || item.pubDate!) : new Date();
      const safeDate = Number.isNaN(pubDate.getTime()) ? new Date() : pubDate;

      const insertedRows = await db
        .insert(newsWireItems)
        .values({
          source: feedDef.source,
          category: feedDef.category,
          title,
          summary: stripHtml(item.contentSnippet || item.content || ""),
          url: link,
          imageUrl,
          publishedAt: safeDate,
        })
        .onConflictDoNothing({ target: newsWireItems.url })
        .returning({ id: newsWireItems.id });

      if (insertedRows.length) inserted += 1;
    }
  }

  const auto = await autoPublishWireItems(50);
  invalidateNewsroomCache([CACHE_TAGS.wire, CACHE_TAGS.home], ["/", "/wire", "/latest"]);
  return { inserted, autoPublished: auto.published, feedsChecked: RSS_FEEDS.length };
}

let activeSyncPromise: Promise<void> | null = null;

let nextCheck = 0;
let lastWireCheck = 0;
let lastPruneCheck = 0;

export async function pruneOldWireAndAuditLogs() {
  const cutoff = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  await Promise.all([
    db.execute(sql`DELETE FROM news_wire_items WHERE imported_article_id IS NOT NULL AND created_at < ${cutoff}`),
    db.execute(sql`DELETE FROM admin_audit_logs WHERE created_at < ${cutoff}`),
  ]);
}

export function ensureFreshOpenData() {
  if (activeSyncPromise) return activeSyncPromise;
  if (Date.now() < nextCheck) return Promise.resolve();
  nextCheck = Date.now() + 60_000;
  activeSyncPromise = refreshDueFeeds().finally(() => { activeSyncPromise = null; });
  return activeSyncPromise;
}

async function refreshDueFeeds() {
  const client = await pool.connect();
  let discard = false;
  try {
    const lock = await client.query("SELECT pg_try_advisory_lock(4893021) AS acquired");
    if (!lock.rows[0].acquired) return;
    try {
      await syncDueFeeds();
    } finally {
      await client.query("SELECT pg_advisory_unlock(4893021)");
    }
  } catch (error) {
    discard = true;
    throw error;
  } finally {
    client.release(discard);
  }
}

async function syncDueFeeds() {

  const [mktStat, macroStat, wireStat] = await Promise.all([
    db.execute<{ latest: Date | null }>(sql`SELECT max(updated_at) AS latest FROM market_instruments WHERE manual_override = false AND source <> 'seed'`),
    db.execute<{ latest: Date | null }>(sql`SELECT max(updated_at) AS latest FROM macro_indicators`),
    db.execute<{ latest: Date | null }>(sql`SELECT max(created_at) AS latest FROM news_wire_items`),
  ]);

  const now = Date.now();
  const mktAge = mktStat.rows[0]?.latest ? now - new Date(mktStat.rows[0].latest).getTime() : Infinity;
  const macroAge = macroStat.rows[0]?.latest ? now - new Date(macroStat.rows[0].latest).getTime() : Infinity;
  const wireAge = wireStat.rows[0]?.latest ? now - new Date(wireStat.rows[0].latest).getTime() : Infinity;

  const tasks: Promise<unknown>[] = [];
  if (mktAge > 5 * 60 * 1000) tasks.push(syncLiveMarketInstruments());
  if (macroAge > 6 * 3600 * 1000) tasks.push(syncMacroEconomyIndicators());
  if (wireAge > 15 * 60 * 1000 && now - lastWireCheck >= 15 * 60 * 1000) {
    lastWireCheck = now;
    tasks.push(syncOpenNewsWires());
  }
  if (now - lastPruneCheck >= 24 * 3600 * 1000) {
    lastPruneCheck = now;
    tasks.push(pruneOldWireAndAuditLogs());
  }

  await Promise.allSettled(tasks);
}
