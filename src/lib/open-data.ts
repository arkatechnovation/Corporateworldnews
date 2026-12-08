import { evaluateSourceCompliance } from "./automation/compliance";
import { safeFetch } from "./automation/security";
import { getAutomationConfig } from "./automation/config";
import Parser from "rss-parser";
import YahooFinance from "yahoo-finance2";
import { eq, sql } from "drizzle-orm";
import { pool, db, marketInstruments, macroIndicators, newsWireItems, newsSources, automationSettings } from "@/db";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";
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

    await db
      .update(marketInstruments)
      .set({
        price: formatMarketPrice(row.symbol, live.price),
        numericPrice: Number(live.price.toFixed(2)),
        changePct: formatPct(live.pct),
        changeAbs: `${live.abs >= 0 ? "+" : "−"}${Math.abs(live.abs).toFixed(2)}`,
        isUp: live.pct >= 0,
        sparklinePoints: live.points.length || row.source === "seed" ? live.points : row.sparklinePoints,
        source: "auto",
        updatedAt: now,
      })
      .where(eq(marketInstruments.id, row.id));
    updated += 1;
  }

  invalidateNewsroomCache([CACHE_TAGS.markets, CACHE_TAGS.home], ["/", "/markets"]);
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
  { source: "PIB India", category: "Government Policy", url: "https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3" },
];

export async function syncOpenNewsWires() {
  let inserted = 0;
  const settings = await db.select().from(automationSettings);
  if (!getAutomationConfig().NEWS_AUTOMATION_ENABLED || settings.some(s =>
    (s.key === "emergency_pause" && s.value === true) || (s.key === "global_automation_enabled" && s.value === false)
  )) return { inserted, feedsChecked: 0 };
  const grants = await db.select().from(newsSources).where(eq(newsSources.isEnabled, true));
  const feeds = RSS_FEEDS.filter(feed => grants.some(source => source.feedUrl === feed.url &&
    source.autoImportEnabled && source.autoPublishEnabled && evaluateSourceCompliance(source).allowed &&
    (source.sourceType !== "pib_rss" || getAutomationConfig().PIB_ENABLED)));
  const results = await Promise.allSettled(
    feeds.map(async (feedDef) => {
      const response = await safeFetch(feedDef.url, { timeoutMs: 7000, maxBytes: 2_000_000, allowedDomains: [new URL(feedDef.url).hostname] });
      if (!response.ok) throw new Error(response.reason);
      const parsed = await rssParser.parseString(response.body);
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

      const pubDate = item.isoDate || item.pubDate ? new Date(item.isoDate || item.pubDate!) : new Date();
      const safeDate = Number.isNaN(pubDate.getTime()) ? new Date() : pubDate;

      const insertedRows = await db
        .insert(newsWireItems)
        .values({
          source: feedDef.source,
          category: feedDef.category,
          title,
          summary: "",
          url: link,
          imageUrl: null,
          publishedAt: safeDate,
        })
        .onConflictDoNothing({ target: newsWireItems.url })
        .returning({ id: newsWireItems.id });

      if (insertedRows.length) inserted += 1;
    }
  }

  invalidateNewsroomCache([CACHE_TAGS.wire, CACHE_TAGS.home], ["/", "/wire", "/latest"]);
  return { inserted, feedsChecked: feeds.length };
}

let activeSyncPromise: Promise<void> | null = null;

let nextCheck = 0;
let lastWireCheck = 0;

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
  if (mktAge >= 60_000) tasks.push(syncLiveMarketInstruments());
  if (macroAge > 6 * 3600 * 1000) tasks.push(syncMacroEconomyIndicators());
  if (wireAge > 15 * 60 * 1000 && now - lastWireCheck >= 15 * 60 * 1000) {
    lastWireCheck = now;
    tasks.push(syncOpenNewsWires());
  }

  await Promise.allSettled(tasks);
}
