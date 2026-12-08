import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import {
  db,
  pool,
  staffUsers,
  authors,
  categories,
  tags,
  mediaAssets,
  articles,
  articleTags,
  homepageSlots,
  breakingAlerts,
  liveBlogs,
  liveBlogEntries,
  marketInstruments,
  epaperEditions,
  staticPages,
} from "./index";
import {
  articles as legacyArticles,
  authors as legacyAuthors,
  categories as legacyCategories,
  marketIndices as legacyIndices,
  stockData as legacyStocks,
  photos,
  articleBody,
} from "../lib/data";
import { informationPages } from "../lib/pages";
import { hashPassword } from "../lib/auth";
import { buildEditorialDoc, extractPlainText } from "../lib/tiptap";
import type { SparklinePoint } from "../lib/types";

function parseRelativeMinutes(time: string): number {
  const val = parseInt(time, 10) || 60;
  if (time.includes("day")) return val * 1440;
  if (time.includes("hour")) return val * 60;
  return val;
}

function makeSparkline(basePrice: number, isUp: boolean): SparklinePoint[] {
  const days = [
    "2026-11-18",
    "2026-11-19",
    "2026-11-20",
    "2026-11-21",
    "2026-11-24",
    "2026-11-25",
    "2026-11-26",
    "2026-11-27",
    "2026-11-28",
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
  ];
  const multipliers = isUp
    ? [0.955, 0.962, 0.958, 0.969, 0.974, 0.971, 0.982, 0.988, 0.985, 0.992, 0.996, 1]
    : [1.045, 1.038, 1.041, 1.031, 1.028, 1.032, 1.021, 1.015, 1.019, 1.009, 1.004, 1];
  return days.map((time, idx) => ({
    time,
    value: Number((basePrice * multipliers[idx]).toFixed(2)),
  }));
}

async function seed() {
  console.log("Seeding Corporateworldnews PostgreSQL database...");

  // 1. Staff Users
  if (process.env.NODE_ENV === "production" && !process.env.ADMIN_SEED_PASSWORD) throw new Error("ADMIN_SEED_PASSWORD is required.");
  const adminEmail = process.env.ADMIN_SEED_EMAIL || "admin@corporatenews.in";
  const adminPass = process.env.ADMIN_SEED_PASSWORD || "Admin@12345";

  const staffSeed = [
    {
      name: "Managing Editor",
      email: adminEmail,
      role: "super_admin",
      passwordHash: hashPassword(adminPass),
      avatarUrl: photos.portrait,
    },
    {
      name: "Ananya Sharma",
      email: "ananya@corporatenews.in",
      role: "managing_editor",
      passwordHash: hashPassword(adminPass),
      avatarUrl: photos.portraitWoman,
    },
    {
      name: "Arjun Mehta",
      email: "markets@corporatenews.in",
      role: "market_ops",
      passwordHash: hashPassword(adminPass),
      avatarUrl: photos.portrait,
    },
  ];

  for (const s of staffSeed) {
    await db
      .insert(staffUsers)
      .values(s)
      .onConflictDoNothing({ target: staffUsers.email });
  }

  const [primaryAdmin] = await db
    .select()
    .from(staffUsers)
    .where(eq(staffUsers.email, adminEmail))
    .limit(1);

  // 2. Authors
  for (const a of legacyAuthors) {
    await db
      .insert(authors)
      .values({
        slug: a.slug,
        name: a.name,
        roleTitle: a.role,
        bio: a.bio,
        image: a.image,
        email: `${a.slug}@corporatenews.in`,
        isActive: true,
      })
      .onConflictDoNothing({ target: authors.slug });
  }
  const allAuthors = await db.select().from(authors);
  const authorBySlug = new Map(allAuthors.map((a) => [a.slug, a]));

  // 3. Categories
  const subNavSlugs = new Set(["markets", "industries"]);
  for (let i = 0; i < legacyCategories.length; i += 1) {
    const c = legacyCategories[i];
    await db
      .insert(categories)
      .values({
        slug: c.slug,
        name: c.name,
        shortName: c.short,
        description: c.description,
        topics: c.topics,
        navOrder: i + 1,
        showInMainNav: true,
        showInSubNav: subNavSlugs.has(c.slug),
      })
      .onConflictDoNothing({ target: categories.slug });
  }
  const allCategories = await db.select().from(categories);
  const categoryBySlug = new Map(allCategories.map((c) => [c.slug, c]));

  // 4. Tags & Company Tickers
  const seedTags = [
    { slug: "tatamotors", name: "Tata Motors", type: "company", tickerSymbol: "TATAMOTORS", exchange: "NSE", description: "Automotive & electric vehicle manufacturer." },
    { slug: "hdfcbank", name: "HDFC Bank", type: "company", tickerSymbol: "HDFCBANK", exchange: "NSE", description: "India's largest private-sector bank." },
    { slug: "reliance", name: "Reliance Industries", type: "company", tickerSymbol: "RELIANCE", exchange: "NSE", description: "Energy, retail, digital services and clean-energy conglomerate." },
    { slug: "infosys", name: "Infosys", type: "company", tickerSymbol: "INFY", exchange: "NSE", description: "Global enterprise technology and AI services leader." },
    { slug: "tcs", name: "Tata Consultancy Services", type: "company", tickerSymbol: "TCS", exchange: "NSE", description: "IT services and enterprise cloud consulting major." },
    { slug: "itc", name: "ITC", type: "company", tickerSymbol: "ITC", exchange: "NSE", description: "Diversified FMCG, hotels, paperboards and agribusiness group." },
    { slug: "adani", name: "Adani Group", type: "company", tickerSymbol: "ADANIENT", exchange: "NSE", description: "Ports, logistics, energy and infrastructure conglomerate." },
    { slug: "rbi", name: "Reserve Bank of India", type: "topic", tickerSymbol: null, exchange: null, description: "Monetary policy, interest rates, banking regulation and liquidity." },
    { slug: "artificial-intelligence", name: "Artificial Intelligence", type: "topic", tickerSymbol: null, exchange: null, description: "Enterprise AI adoption, chips and digital transformation." },
    { slug: "ipo-watch", name: "IPO Watch", type: "topic", tickerSymbol: null, exchange: null, description: "Primary market listings, DRHP filings and institutional demand." },
  ];

  for (const t of seedTags) {
    await db
      .insert(tags)
      .values(t)
      .onConflictDoNothing({ target: tags.slug });
  }
  const allTags = await db.select().from(tags);
  const tagBySlug = new Map(allTags.map((t) => [t.slug, t]));

  // 5. Media Assets
  for (const [key, url] of Object.entries(photos)) {
    const existing = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.url, url))
      .limit(1);
    if (!existing.length) {
      await db.insert(mediaAssets).values({
        url,
        storageKey: `pexels/${key}`,
        filename: `${key}.jpeg`,
        mimeType: "image/jpeg",
        altText: `Editorial stock photo: ${key}`,
        credit: "Pexels",
        sourceType: "pexels",
        uploadedBy: primaryAdmin?.id ?? null,
      });
    }
  }
  const allMedia = await db.select().from(mediaAssets);
  const mediaByUrl = new Map(allMedia.map((m) => [m.url, m]));

  // 6. Articles
  const now = Date.now();
  for (let i = 0; i < legacyArticles.length; i += 1) {
    const item = legacyArticles[i];
    const cat = categoryBySlug.get(item.category);
    const author = authorBySlug.get(item.author) ?? allAuthors[0];
    if (!cat || !author) continue;

    const paragraphs = articleBody(item);
    const doc = buildEditorialDoc({
      paragraphs,
      sectionTitle:
        item.category === "markets"
          ? "Market signals and institutional flows"
          : item.category === "economy"
          ? "Macro indicators and policy trajectory"
          : "A changing landscape for Indian business",
      quote:
        "The next phase of growth will belong to businesses that combine ambition with disciplined execution.",
      closingTitle: "What to watch next",
    });

    const plainText = extractPlainText(doc);
    const minutesAgo = parseRelativeMinutes(item.time);
    const publishedAt = new Date(now - minutesAgo * 60 * 1000);

    const format =
      item.category === "opinion"
        ? "opinion"
        : item.topic === "Interviews"
        ? "interview"
        : item.premium
        ? "analysis"
        : "news";

    await db
      .insert(articles)
      .values({
        slug: item.slug,
        title: item.title,
        summary: item.summary,
        kicker: item.topic.toUpperCase(),
        format,
        categoryId: cat.id,
        topic: item.topic,
        authorId: author.id,
        mediaId: mediaByUrl.get(item.image)?.id ?? null,
        imageUrl: item.image,
        imageAlt: item.imageAlt,
        imageCaption: `${item.imageAlt}. Editorial coverage.`,
        imageCredit: "Photography: Pexels",
        contentBlocks: doc,
        keyTakeaways: [
          `Key ${cat.shortName.toLowerCase()} focus on ${item.topic} execution and capital discipline.`,
          "Institutional investors are prioritizing sustainable margins and clear governance.",
          "Domestic demand and digital infrastructure remain primary growth catalysts.",
        ],
        plainText,
        readTime: item.readTime,
        status: "published",
        edition: item.category === "world" ? "global" : "both",
        isPremium: Boolean(item.premium),
        isBreaking: item.slug === "markets-record-high",
        isFeatured: i < 6,
        publishedAt,
        seoTitle: item.title,
        seoDescription: item.summary,
        viewCount: Math.max(120, 4800 - i * 85),
        updatedBy: primaryAdmin?.id ?? null,
        createdAt: publishedAt,
        updatedAt: publishedAt,
      })
      .onConflictDoNothing({ target: articles.slug });
  }

  const allDbArticles = await db.select().from(articles);
  const articleBySlug = new Map(allDbArticles.map((a) => [a.slug, a]));

  // Link tags to relevant articles
  const tagLinks: Array<[string, string]> = [
    ["tata-motors-ev-expansion", "tatamotors"],
    ["hdfc-bank-results", "hdfcbank"],
    ["reliance-green-energy", "reliance"],
    ["infosys-ai-deals", "infosys"],
    ["infosys-ai-deals", "artificial-intelligence"],
    ["tcs-cloud-partnership", "tcs"],
    ["itc-diversification", "itc"],
    ["adani-infrastructure", "adani"],
    ["rbi-rate-decision", "rbi"],
    ["india-ai-enterprise", "artificial-intelligence"],
    ["ipo-pipeline", "ipo-watch"],
  ];

  for (const [artSlug, tSlug] of tagLinks) {
    const art = articleBySlug.get(artSlug);
    const tg = tagBySlug.get(tSlug);
    if (art && tg) {
      await db
        .insert(articleTags)
        .values({ articleId: art.id, tagId: tg.id })
        .onConflictDoNothing();
    }
  }

  // 7. Homepage Slots (mirrors existing HomePage layout dynamically)
  const slotMap: Array<[string, number, string]> = [
    ["hero_lead", 0, "india-inc-next-chapter"],
    ["hero_spotlight", 0, "tata-motors-ev-expansion"],
    ["hero_spotlight", 1, "rbi-rate-decision"],
    ["hero_perspective", 0, "india-growth-outlook"],
    ["corporate_feature", 0, "reliance-green-energy"],
    ["corporate_mid", 0, "hdfc-bank-results"],
    ["corporate_mid", 1, "infosys-ai-deals"],
    ["corporate_radar", 0, "adani-infrastructure"],
    ["corporate_radar", 1, "tcs-cloud-partnership"],
    ["corporate_radar", 2, "ma-steel-deal"],
    ["corporate_radar", 3, "corporate-governance"],
    ["latest_main", 0, "markets-record-high"],
    ["latest_main", 1, "startup-funding-resurgence"],
    ["latest_main", 2, "msme-digital-growth"],
    ["latest_main", 3, "clean-energy-investment"],
    ["most_read", 0, "india-inc-next-chapter"],
    ["most_read", 1, "rbi-rate-decision"],
    ["most_read", 2, "india-ai-enterprise"],
    ["most_read", 3, "ipo-pipeline"],
    ["most_read", 4, "leadership-new-playbook"],
    ["market_feature", 0, "markets-record-high"],
    ["market_brief", 0, "ipo-pipeline"],
    ["market_brief", 1, "mutual-fund-flows"],
    ["world_feature", 0, "manufacturing-india"],
    ["world_story", 0, "adani-infrastructure"],
    ["world_story", 1, "itc-diversification"],
    ["world_story", 2, "ma-steel-deal"],
    ["world_story", 3, "tcs-cloud-partnership"],
    ["industry_feature", 0, "manufacturing-india"],
    ["industry_secondary", 0, "clean-energy-investment"],
    ["industry_headline", 0, "healthcare-expansion"],
    ["industry_headline", 1, "infrastructure-corridors"],
    ["industry_headline", 2, "real-estate-office"],
    ["industry_headline", 3, "retail-consumption"],
    ["tech_feature", 0, "india-ai-enterprise"],
    ["tech_story", 0, "infosys-ai-deals"],
    ["tech_story", 1, "cybersecurity-priority"],
    ["tech_story", 2, "saas-global"],
    ["startup_feature", 0, "startup-funding-resurgence"],
    ["startup_secondary", 0, "founder-story"],
    ["startup_headline", 0, "msme-digital-growth"],
    ["startup_headline", 1, "venture-capital"],
    ["startup_headline", 2, "msme-credit"],
    ["startup_headline", 3, "msme-export"],
    ["economy_lead", 0, "gdp-growth"],
    ["economy_headline", 0, "rbi-rate-decision"],
    ["economy_headline", 1, "budget-tax-reforms"],
    ["economy_headline", 2, "inflation-outlook"],
    ["economy_headline", 3, "global-trade-reset"],
    ["leadership_feature", 0, "leadership-new-playbook"],
    ["leadership_headline", 0, "ceo-appointment"],
    ["leadership_headline", 1, "leadership-culture"],
    ["leadership_headline", 2, "founder-story"],
    ["opinion_grid", 0, "india-growth-outlook"],
    ["opinion_grid", 1, "investing-long-view"],
    ["opinion_grid", 2, "future-of-work"],
    ["premium_carousel", 0, "india-inc-next-chapter"],
    ["premium_carousel", 1, "india-ai-enterprise"],
    ["premium_carousel", 2, "manufacturing-india"],
    ["premium_carousel", 3, "leadership-new-playbook"],
    ["premium_carousel", 4, "india-growth-outlook"],
    ["premium_carousel", 5, "founder-story"],
  ];

  for (const [zone, position, artSlug] of slotMap) {
    const art = articleBySlug.get(artSlug);
    if (!art) continue;
    await db
      .insert(homepageSlots)
      .values({
        edition: "india",
        zone,
        position,
        articleId: art.id,
        updatedBy: primaryAdmin?.id ?? null,
      })
      .onConflictDoNothing();
  }

  // 8. Breaking Alerts
  const existingAlerts = await db.select().from(breakingAlerts).limit(1);
  if (!existingAlerts.length) {
    const breakingArt = articleBySlug.get("markets-record-high");
    await db.insert(breakingAlerts).values({
      label: "BREAKING NEWS",
      headline: "Sensex hits a new milestone as banking stocks lead a broad market rally",
      targetUrl: "/article/markets-record-high",
      articleId: breakingArt?.id ?? null,
      priority: 1,
      isActive: true,
      createdBy: primaryAdmin?.id ?? null,
    });
  }

  // 9. Live Blog (Markets Live)
  const existingBlog = await db
    .select()
    .from(liveBlogs)
    .where(eq(liveBlogs.slug, "markets-live-sensex-nifty-rally"))
    .limit(1);

  if (!existingBlog.length) {
    const marketsCat = categoryBySlug.get("markets");
    const arjun = authorBySlug.get("arjun-mehta") ?? allAuthors[0];
    const [blog] = await db
      .insert(liveBlogs)
      .values({
        slug: "markets-live-sensex-nifty-rally",
        title: "Markets Live: Sensex scales fresh highs as banking & IT stocks rally",
        summary:
          "Follow minute-by-minute updates from Dalal Street as domestic institutional inflows, RBI rate stability, and heavyweight financials drive benchmark indices.",
        categoryId: marketsCat?.id ?? null,
        imageUrl: photos.markets,
        status: "live",
        pinnedHighlights: [
          { id: "hl-1", text: "Sensex tops 82,725 (+0.68%) led by HDFC Bank and Tata Motors", time: "10:42 AM IST" },
          { id: "hl-2", text: "Nifty 50 holds firmly above 25,340 with Bank Nifty gaining +0.91%", time: "10:15 AM IST" },
          { id: "hl-3", text: "Rupee strengthens marginally against USD to 83.72 amid steady FPI flows", time: "09:30 AM IST" },
        ],
        createdBy: primaryAdmin?.id ?? null,
      })
      .returning();

    if (blog && arjun) {
      const entries = [
        {
          title: "Closing Bell Approach: Financials and Auto stocks sustain momentum",
          bodyText:
            "Benchmark indices hold onto morning gains in late-session trade. Bank Nifty leads sectoral gainers with private lenders witnessing strong institutional buying.",
          isPinned: true,
          minsAgo: 12,
        },
        {
          title: "Tata Motors surges over 3% following ₹18,000 crore EV capex blueprint",
          bodyText:
            "Shares of Tata Motors climbed 3.24% to ₹982.45 after management detailed localized battery manufacturing timelines and fresh EV model launches.",
          isPinned: true,
          minsAgo: 35,
        },
        {
          title: "IT index edges lower on selective profit booking in Infosys, Wipro",
          bodyText:
            "While enterprise AI contract pipelines remain healthy, Nifty IT slipped 0.24% as traders locked in recent gains ahead of US macro releases.",
          isPinned: false,
          minsAgo: 64,
        },
        {
          title: "Opening Bell: Nifty opens above 25,250; global cues supportive",
          bodyText:
            "Indian equities began the session on a firm footing, tracking overnight gains in global technology benchmarks and softening crude oil prices at $74.82/bbl.",
          isPinned: false,
          minsAgo: 110,
        },
      ];

      for (const e of entries) {
        await db.insert(liveBlogEntries).values({
          liveBlogId: blog.id,
          authorId: arjun.id,
          title: e.title,
          bodyText: e.bodyText,
          isPinned: e.isPinned,
          publishedAt: new Date(now - e.minsAgo * 60 * 1000),
          updatedAt: new Date(now - e.minsAgo * 60 * 1000),
        });
      }
    }
  }

  // 10. Market Instruments
  const yahooTickerMap: Record<string, string> = {
    NIFTY50: "^NSEI",
    SENSEX: "^BSESN",
    BANKNIFTY: "^NSEBANK",
    NIFTYIT: "^CNXIT",
    USDINR: "INR=X",
    GOLD: "GC=F",
    CRUDEOIL: "CL=F",
    TATAMOTORS: "TMPV.NS",
    TATAMOTORS_ACTIVE: "TMPV.NS",
    HDFCBANK: "HDFCBANK.NS",
    RELIANCE: "RELIANCE.NS",
    RELIANCE_ACTIVE: "RELIANCE.NS",
    BAJFINANCE: "BAJFINANCE.NS",
    INFY: "INFY.NS",
    WIPRO: "WIPRO.NS",
    HCLTECH: "HCLTECH.NS",
    TECHM: "TECHM.NS",
    ICICIBANK_ACTIVE: "ICICIBANK.NS",
    BHARTIARTL_ACTIVE: "BHARTIARTL.NS",
  };

  const instrumentSeed = [
    ...legacyIndices.map((m, idx) => {
      const sym = m.name.replace(/[^A-Z0-9]/gi, "").toUpperCase();
      const num = parseFloat(m.value.replace(/[^0-9.]/g, "")) || 100;
      const group =
        m.name === "USD/INR" ? "currency" : m.name === "GOLD" || m.name === "CRUDE OIL" ? "commodity" : "index";
      return {
        symbol: sym,
        name: m.name,
        group,
        price: m.value,
        numericPrice: num,
        changePct: m.change,
        changeAbs: m.up ? "+0.72%" : "-0.24%",
        isUp: m.up,
        sparklinePoints: makeSparkline(num, m.up),
        yahooTicker: yahooTickerMap[sym] ?? null,
        displayOrder: idx,
        manualOverride: false,
        source: "seed",
      };
    }),
    ...legacyStocks["Top gainers"].map((s, idx) => {
      const num = parseFloat(s.value.replace(/,/g, "")) || 100;
      return {
        symbol: s.symbol,
        name: s.name,
        group: "gainer",
        price: s.value,
        numericPrice: num,
        changePct: s.change,
        isUp: s.up,
        sparklinePoints: makeSparkline(num, s.up),
        yahooTicker: yahooTickerMap[s.symbol] ?? null,
        displayOrder: idx,
        manualOverride: false,
        source: "seed",
      };
    }),
    ...legacyStocks["Top losers"].map((s, idx) => {
      const num = parseFloat(s.value.replace(/,/g, "")) || 100;
      return {
        symbol: s.symbol,
        name: s.name,
        group: "loser",
        price: s.value,
        numericPrice: num,
        changePct: s.change,
        isUp: s.up,
        sparklinePoints: makeSparkline(num, s.up),
        yahooTicker: yahooTickerMap[s.symbol] ?? null,
        displayOrder: idx,
        manualOverride: false,
        source: "seed",
      };
    }),
    ...legacyStocks["Most active"].map((s, idx) => {
      const sym = `${s.symbol}_ACTIVE`;
      const num = parseFloat(s.value.replace(/,/g, "")) || 100;
      return {
        symbol: sym,
        name: s.name,
        group: "active",
        price: s.value,
        numericPrice: num,
        changePct: s.change,
        isUp: s.up,
        sparklinePoints: makeSparkline(num, s.up),
        yahooTicker: yahooTickerMap[sym] ?? null,
        displayOrder: idx,
        manualOverride: false,
        source: "seed",
      };
    }),
  ];

  for (const inst of instrumentSeed) {
    await db
      .insert(marketInstruments)
      .values(inst)
      .onConflictDoNothing({ target: marketInstruments.symbol });
  }

  // 11. ePaper Edition
  const todayIso = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const lead = articleBySlug.get("india-inc-next-chapter");
  const featuredIds = ["tata-motors-ev-expansion", "rbi-rate-decision", "reliance-green-energy", "india-ai-enterprise"]
    .map((s) => articleBySlug.get(s)?.id)
    .filter((id): id is number => typeof id === "number");

  await db
    .insert(epaperEditions)
    .values({
      editionDate: todayIso,
      region: "india",
      volumeLabel: "INDIA EDITION · VOL. 01 · NO. 026",
      status: "published",
      leadArticleId: lead?.id ?? null,
      featuredArticleIds: featuredIds,
      marketSummary: "NIFTY 50: 25,342.80 (+0.72%) · SENSEX: 82,725.28 (+0.68%) · BANK NIFTY: 56,184.30 (+0.91%)",
      editorsNote:
        "Independent reporting. Meaningful context. Every day. Corporate News brings clarity to a world of business headlines.",
    })
    .onConflictDoNothing();

  // 12. Static Information Pages
  for (const [slug, page] of Object.entries(informationPages)) {
    await db
      .insert(staticPages)
      .values({
        slug,
        eyebrow: page.eyebrow,
        title: page.title,
        introduction: page.introduction,
        sections: page.sections,
        updatedBy: primaryAdmin?.id ?? null,
      })
      .onConflictDoNothing({ target: staticPages.slug });
  }

  // Ensure FTS search vector query works cleanly
  await db.execute(sql`SELECT count(*) FROM articles`);

  console.log("Seed complete.");
  await pool.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
