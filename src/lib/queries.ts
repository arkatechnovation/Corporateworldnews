import { articles as demoStories, photos } from "./data";
import { unstable_cache } from "next/cache";
import { and, desc, eq, asc, inArray, or, sql, gte, lte, isNull } from "drizzle-orm";
import {
  db,
  articles,
  authors,
  categories,
  tags,
  articleTags,
  homepageSlots,
  breakingAlerts,
  liveBlogs,
  liveBlogEntries,
  marketInstruments,
  epaperEditions,
  staticPages,
  slugRedirects,
  macroIndicators,
  newsWireItems,
} from "@/db";
import { CACHE_TAGS } from "@/lib/cache";
import type {
  ArticleContentDoc,
  ArticleFormat,
  EditionScope,
  MarketGroup,
  PublicArticle,
  PublicAuthor,
  PublicBreakingAlert,
  PublicCategory,
  PublicEpaper,
  PublicLiveBlog,
  PublicMacroIndicator,
  PublicMarketInstrument,
  PublicTag,
  PublicWireItem,
  StaticPageSection,
} from "@/lib/types";

export type {
  PublicArticle,
  PublicAuthor,
  PublicBreakingAlert,
  PublicCategory,
  PublicEpaper,
  PublicLiveBlog,
  PublicMacroIndicator,
  PublicMarketInstrument,
  PublicTag,
  PublicWireItem,
};

export function formatRelativeTime(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return "Just now";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffMs = Math.max(0, Date.now() - d.getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return "Just now";
  if (mins < 60) return `${mins} minutes ago`;
  const hours = Math.floor(mins / 60);
  if (hours === 1) return "1 hour ago";
  if (hours < 24) return `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "1 day ago";
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

export function formatIstDateTime(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const datePart = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  const timePart = d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
  return `${datePart} · Updated ${timePart} IST`;
}

async function fetchJoinedArticles(whereClause?: ReturnType<typeof and>, limit = 100): Promise<PublicArticle[]> {
  const rows = await db
    .select({
      article: {
        id: articles.id,
        slug: articles.slug,
        title: articles.title,
        summary: articles.summary,
        kicker: articles.kicker,
        format: articles.format,
        topic: articles.topic,
        imageUrl: articles.imageUrl,
        imageAlt: articles.imageAlt,
        imageCaption: articles.imageCaption,
        imageCredit: articles.imageCredit,
        publishedAt: articles.publishedAt,
        createdAt: articles.createdAt,
        updatedAt: articles.updatedAt,
        readTime: articles.readTime,
        isPremium: articles.isPremium,
        isBreaking: articles.isBreaking,
        isFeatured: articles.isFeatured,
        edition: articles.edition,
        correctionNote: articles.correctionNote,
        contentBlocks: articles.contentBlocks,
        keyTakeaways: articles.keyTakeaways,
        viewCount: articles.viewCount,
      },
      category: categories,
      author: authors,
    })
    .from(articles)
    .innerJoin(categories, eq(articles.categoryId, categories.id))
    .innerJoin(authors, eq(articles.authorId, authors.id))
    .where(and(whereClause, sql`NOT (
      ${articles.createdAt} = ${articles.updatedAt}
      AND (${articles.slug}, ${articles.title}) IN (
        ${sql.join(demoStories.map(story => sql`(${story.slug}, ${story.title})`), sql`, `)}
      )
    )`))
    .orderBy(desc(articles.publishedAt), desc(articles.id))
    .limit(limit);

  if (!rows.length) return [];

  const articleIds = rows.map((r) => r.article.id);
  const tagRows = await db
    .select({
      articleId: articleTags.articleId,
      tag: tags,
    })
    .from(articleTags)
    .innerJoin(tags, eq(articleTags.tagId, tags.id))
    .where(inArray(articleTags.articleId, articleIds));

  const tagsByArticle = new Map<number, PublicTag[]>();
  for (const row of tagRows) {
    const existing = tagsByArticle.get(row.articleId) ?? [];
    existing.push({
      id: row.tag.id,
      slug: row.tag.slug,
      name: row.tag.name,
      type: row.tag.type,
      tickerSymbol: row.tag.tickerSymbol,
      exchange: row.tag.exchange,
      description: row.tag.description,
    });
    tagsByArticle.set(row.articleId, existing);
  }

  return rows.map(({ article, category, author }) => {
    const pubDate = article.publishedAt ?? article.createdAt;
    const updDate = article.updatedAt ?? pubDate;
    return {
      id: article.id,
      slug: article.slug,
      title: article.title,
      summary: article.summary,
      kicker: article.kicker,
      format: (article.format || "news") as ArticleFormat,
      category: category.slug,
      categoryName: category.name,
      categoryShort: category.shortName,
      topic: article.topic,
      author: author.slug,
      authorName: author.name,
      authorRole: author.roleTitle,
      authorImage: author.image,
      authorBio: author.bio,
      image: article.imageUrl,
      imageAlt: article.imageAlt,
      imageCaption: article.imageCaption,
      imageCredit: article.imageCredit,
      time: formatRelativeTime(pubDate),
      publishedAtIso: pubDate.toISOString(),
      updatedAtIso: updDate.toISOString(),
      readTime: article.readTime,
      premium: article.isPremium,
      isBreaking: article.isBreaking,
      isFeatured: article.isFeatured,
      edition: (article.edition || "both") as EditionScope,
      correctionNote: article.correctionNote,
      contentBlocks: article.contentBlocks,
      keyTakeaways: Array.isArray(article.keyTakeaways) ? article.keyTakeaways : [],
      tags: tagsByArticle.get(article.id) ?? [],
      viewCount: article.viewCount,
    };
  });
}

export const getCategories = unstable_cache(
  async (): Promise<PublicCategory[]> => {
    const rows = await db.select().from(categories).orderBy(asc(categories.navOrder), asc(categories.id));
    return rows.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      short: c.shortName,
      description: c.description,
      topics: Array.isArray(c.topics) ? c.topics : [],
      navOrder: c.navOrder,
      showInMainNav: c.showInMainNav,
      showInSubNav: c.showInSubNav,
    }));
  },
  ["public-categories"],
  { revalidate: 300, tags: [CACHE_TAGS.categories] }
);

export const getAuthors = unstable_cache(
  async (): Promise<PublicAuthor[]> => {
    const rows = await db.select().from(authors).where(eq(authors.isActive, true)).orderBy(asc(authors.id));
    return rows.map((a) => ({
      id: a.id,
      slug: a.slug,
      name: a.name,
      role: a.roleTitle,
      bio: a.bio,
      image: a.image,
      email: a.email,
      twitterHandle: a.twitterHandle,
      linkedinUrl: a.linkedinUrl,
    }));
  },
  ["public-authors"],
  { revalidate: 300, tags: [CACHE_TAGS.authors] }
);

export const getTags = unstable_cache(
  async (): Promise<PublicTag[]> => {
    const rows = await db.select().from(tags).orderBy(asc(tags.name));
    return rows.map((t) => ({
      id: t.id,
      slug: t.slug,
      name: t.name,
      type: t.type,
      tickerSymbol: t.tickerSymbol,
      exchange: t.exchange,
      description: t.description,
    }));
  },
  ["public-tags"],
  { revalidate: 300, tags: [CACHE_TAGS.tags] }
);

export const getPublishedArticles = unstable_cache(
  async (limit = 100): Promise<PublicArticle[]> => {
    return fetchJoinedArticles(
      and(eq(articles.status, "published"), or(isNull(articles.publishedAt), lte(articles.publishedAt, new Date()))),
      limit
    );
  },
  ["public-published-articles"],
  { revalidate: 60, tags: [CACHE_TAGS.articles] }
);

export async function getArticleBySlugOrRedirect(slug: string): Promise<{
  article: PublicArticle | null;
  redirectSlug: string | null;
}> {
  const cachedFetch = unstable_cache(
    async () => {
      const list = await fetchJoinedArticles(
        and(eq(articles.slug, slug), eq(articles.status, "published")),
        1
      );
      if (list[0]) return { article: list[0], redirectSlug: null };

      const [redir] = await db
        .select()
        .from(slugRedirects)
        .where(eq(slugRedirects.oldSlug, slug))
        .limit(1);
      return { article: null, redirectSlug: redir?.newSlug ?? null };
    },
    [`public-article-${slug}`],
    { revalidate: 60, tags: [CACHE_TAGS.articles, CACHE_TAGS.article(slug)] }
  );
  return cachedFetch();
}

export const getBreakingAlerts = unstable_cache(
  async (): Promise<PublicBreakingAlert[]> => {
    const now = new Date();
    const rows = await db
      .select()
      .from(breakingAlerts)
      .where(
        and(
          eq(breakingAlerts.isActive, true),
          sql`NOT (${breakingAlerts.targetUrl} IS NOT DISTINCT FROM '/article/markets-record-high' AND ${breakingAlerts.headline} = 'Sensex hits a new milestone as banking stocks lead a broad market rally')`,
          lte(breakingAlerts.startsAt, now),
          or(isNull(breakingAlerts.expiresAt), gte(breakingAlerts.expiresAt, now))
        )
      )
      .orderBy(asc(breakingAlerts.priority), desc(breakingAlerts.updatedAt))
      .limit(5);

    return rows.map((r) => ({
      id: r.id,
      label: r.label,
      headline: r.headline,
      targetUrl: r.targetUrl,
      priority: r.priority,
      startsAtIso: r.startsAt.toISOString(),
    }));
  },
  ["public-breaking-alerts"],
  { revalidate: 30, tags: [CACHE_TAGS.breaking] }
);

export const getMarketInstruments = unstable_cache(
  async () => {
    const rows = await db
      .select()
      .from(marketInstruments)
      .where(sql`${marketInstruments.source} <> 'seed'`)
      .orderBy(asc(marketInstruments.displayOrder), asc(marketInstruments.id));

    const mapped: PublicMarketInstrument[] = rows.map((m) => ({
      id: m.id,
      symbol: m.symbol,
      name: m.name,
      group: m.group as MarketGroup,
      price: m.price,
      numericPrice: m.numericPrice,
      changePct: m.changePct,
      changeAbs: m.changeAbs,
      up: m.isUp,
      sparklinePoints: Array.isArray(m.sparklinePoints) ? m.sparklinePoints : [],
      updatedAtIso: m.updatedAt.toISOString(),
    }));

    const movers = mapped.filter(row => ["gainer", "loser"].includes(row.group));
    const percent = (row: PublicMarketInstrument) => Number(row.changePct.replace("−", "-").replace("%", ""));
    return {
      all: mapped,
      strip: mapped.filter((m) => ["index", "currency", "commodity"].includes(m.group)),
      gainers: movers.filter(row => percent(row) > 0).sort((a, b) => percent(b) - percent(a)),
      losers: movers.filter(row => percent(row) < 0).sort((a, b) => percent(a) - percent(b)),
      active: mapped.filter((m) => m.group === "active"),
      indices: mapped.filter((m) => m.group === "index"),
      commodities: mapped.filter((m) => m.group === "commodity"),
      currencies: mapped.filter((m) => m.group === "currency"),
    };
  },
  ["public-markets"],
  { revalidate: 30, tags: [CACHE_TAGS.markets] }
);

export const getHomepageData = unstable_cache(
  async (edition: "india" | "global" = "india") => {
    const allArticles = await getFrontPageStories();
    const [slotRows, alerts, blogs] = await Promise.all([
      db
        .select()
        .from(homepageSlots)
        .where(eq(homepageSlots.edition, edition))
        .orderBy(asc(homepageSlots.zone), asc(homepageSlots.position)),
      getBreakingAlerts(),
      getLiveBlogs(),
    ]);

    const byId = new Map(allArticles.map((a) => [a.id, a]));
    const now = Date.now();
    const zones: Record<string, PublicArticle[]> = {};

    for (const slot of slotRows) {
      if (slot.expiresAt && slot.expiresAt.getTime() < now) continue;
      const art = byId.get(slot.articleId);
      if (!art) continue;
      const hydrated: PublicArticle = {
        ...art,
        title: slot.customHeadline || art.title,
        summary: slot.customSummary || art.summary,
      };
      if (!zones[slot.zone]) zones[slot.zone] = [];
      zones[slot.zone].push(hydrated);
    }

    const globalUsed = new Set<string>();
    const pick = (zone: string, count: number, categorySlug?: string, excludeSlugs = new Set<string>()) => {
      const pinned = (zones[zone] ?? []).filter((a) => !excludeSlugs.has(a.slug));
      const picked = [...pinned.slice(0, count)];
      if (picked.length < count) {
        const pool = categorySlug
          ? allArticles.filter((a) => a.category === categorySlug)
          : allArticles;
        for (const item of pool) {
          if (picked.length >= count) break;
          if (!picked.some((p) => p.slug === item.slug) && !excludeSlugs.has(item.slug) && !globalUsed.has(item.slug)) {
            picked.push(item);
          }
        }
        if (picked.length < count && categorySlug) {
          for (const item of pool) {
            if (picked.length >= count) break;
            if (!picked.some((p) => p.slug === item.slug) && !excludeSlugs.has(item.slug)) {
              picked.push(item);
            }
          }
        }
      }
      picked.forEach((story) => globalUsed.add(story.slug));
      return picked;
    };

    const heroLead = pick("hero_lead", 1)[0] ?? allArticles[0];
    const heroSpotlight = pick("hero_spotlight", 2);
    const heroPerspective = pick("hero_perspective", 1, "opinion")[0] ?? pick("hero_perspective", 1)[0];
    const corporateFeature = pick("corporate_feature", 1, "corporate")[0];
    const corporateMid = pick("corporate_mid", 2, "corporate");
    const corporateRadar = pick("corporate_radar", 4, "corporate");
    const latestMain = pick("latest_main", 4);
    const latestSlugs = new Set(latestMain.map((a) => a.slug));
    const pinnedMostRead = zones["most_read"] ?? [];
    const byViews = [...allArticles]
      .filter((a) => a.viewCount > 0 && !latestSlugs.has(a.slug))
      .sort((a, b) => b.viewCount - a.viewCount);
    const mostRead: PublicArticle[] = [...pinnedMostRead.slice(0, 5)];
    for (const candidate of [...byViews, ...allArticles.filter((a) => !latestSlugs.has(a.slug))]) {
      if (mostRead.length >= 5) break;
      if (!mostRead.some((m) => m.slug === candidate.slug)) {
        mostRead.push(candidate);
      }
    }
    const marketFeature = pick("market_feature", 1, "markets")[0];
    const marketBriefs = pick("market_brief", 2, "markets");
    const worldFeature = pick("world_feature", 1, "world")[0];
    const worldStories = pick("world_story", 4, "world");
    const industryFeature = pick("industry_feature", 1, "industries")[0];
    const industrySecondary = pick("industry_secondary", 1, "industries")[0];
    const industryHeadlines = pick("industry_headline", 4, "industries");
    const techFeature = pick("tech_feature", 1, "technology")[0];
    const techStories = pick("tech_story", 3, "technology");
    const startupFeature = pick("startup_feature", 1, "startups")[0];
    const startupSecondary = pick("startup_secondary", 1, "startups")[0];
    const startupHeadlines = pick("startup_headline", 4, "msme");
    const economyLead = pick("economy_lead", 1, "economy")[0];
    const economyHeadlines = pick("economy_headline", 4, "economy");
    const leadershipFeature = pick("leadership_feature", 1, "leadership")[0];
    const leadershipHeadlines = pick("leadership_headline", 3, "leadership");
    const opinionGrid = pick("opinion_grid", 3, "opinion");
    const premiumCarousel = (zones["premium_carousel"]?.length
      ? zones["premium_carousel"]
      : allArticles.filter((a) => a.premium)
    ).slice(0, 6);

    return {
      allArticles,
      alerts,
      activeLiveBlog: blogs.find((b) => b.status === "live") ?? null,
      justIn: allArticles.slice(0, 6),
      slots: {
        heroLead,
        heroSpotlight,
        heroPerspective,
        corporateFeature,
        corporateMid,
        corporateRadar,
        latestMain,
        mostRead,
        marketFeature,
        marketBriefs,
        worldFeature,
        worldStories,
        industryFeature,
        industrySecondary,
        industryHeadlines,
        techFeature,
        techStories,
        startupFeature,
        startupSecondary,
        startupHeadlines,
        economyLead,
        economyHeadlines,
        leadershipFeature,
        leadershipHeadlines,
        opinionGrid,
        premiumCarousel,
      },
    };
  },
  ["public-homepage"],
  { revalidate: 45, tags: [CACHE_TAGS.home, CACHE_TAGS.wire, CACHE_TAGS.articles, CACHE_TAGS.breaking, CACHE_TAGS.live] }
);

export const getLiveBlogs = unstable_cache(
  async (): Promise<PublicLiveBlog[]> => {
    const blogRows = await db
      .select({
        blog: liveBlogs,
        category: categories,
      })
      .from(liveBlogs)
      .leftJoin(categories, eq(liveBlogs.categoryId, categories.id))
      .where(sql`NOT (${liveBlogs.slug} = 'markets-live-sensex-nifty-rally' AND ${liveBlogs.title} = 'Markets Live: Sensex scales fresh highs as banking & IT stocks rally' AND ${liveBlogs.updatedAt} = ${liveBlogs.startedAt})`)
      .orderBy(desc(liveBlogs.startedAt));

    if (!blogRows.length) return [];
    const blogIds = blogRows.map((b) => b.blog.id);

    const entryRows = await db
      .select({
        entry: liveBlogEntries,
        author: authors,
      })
      .from(liveBlogEntries)
      .leftJoin(authors, eq(liveBlogEntries.authorId, authors.id))
      .where(inArray(liveBlogEntries.liveBlogId, blogIds))
      .orderBy(desc(liveBlogEntries.publishedAt));

    const entriesByBlog = new Map<number, PublicLiveBlog["entries"]>();
    for (const row of entryRows) {
      const list = entriesByBlog.get(row.entry.liveBlogId) ?? [];
      list.push({
        id: row.entry.id,
        title: row.entry.title,
        bodyText: row.entry.bodyText,
        imageUrl: row.entry.imageUrl,
        isPinned: row.entry.isPinned,
        publishedAtIso: row.entry.publishedAt.toISOString(),
        authorName: row.author?.name ?? "Newsroom Desk",
        authorSlug: row.author?.slug ?? "ananya-sharma",
        authorImage: row.author?.image ?? "",
      });
      entriesByBlog.set(row.entry.liveBlogId, list);
    }

    return blogRows.map(({ blog, category }) => ({
      id: blog.id,
      slug: blog.slug,
      title: blog.title,
      summary: blog.summary,
      categorySlug: category?.slug ?? null,
      categoryName: category?.name ?? null,
      imageUrl: blog.imageUrl,
      status: blog.status,
      pinnedHighlights: Array.isArray(blog.pinnedHighlights) ? blog.pinnedHighlights : [],
      startedAtIso: blog.startedAt.toISOString(),
      updatedAtIso: blog.updatedAt.toISOString(),
      entries: entriesByBlog.get(blog.id) ?? [],
    }));
  },
  ["public-live-blogs"],
  { revalidate: 15, tags: [CACHE_TAGS.live] }
);

export async function getLiveBlogBySlug(slug: string): Promise<PublicLiveBlog | null> {
  const all = await getLiveBlogs();
  return all.find((b) => b.slug === slug) ?? null;
}

export const getEpaperArchive = unstable_cache(
  async (region = "india"): Promise<PublicEpaper[]> => {
    const rows = await db
      .select()
      .from(epaperEditions)
      .where(and(eq(epaperEditions.region, region), eq(epaperEditions.status, "published"), sql`(${epaperEditions.volumeLabel} IS DISTINCT FROM 'INDIA EDITION · VOL. 01 · NO. 026' OR ${epaperEditions.marketSummary} IS DISTINCT FROM 'NIFTY 50: 25,342.80 (+0.72%) · SENSEX: 82,725.28 (+0.68%) · BANK NIFTY: 56,184.30 (+0.91%)')`))
      .orderBy(desc(epaperEditions.editionDate))
      .limit(30);

    if (!rows.length) return [];
    const allArticles = await getPublishedArticles(120);
    const byId = new Map(allArticles.map((a) => [a.id, a]));

    return rows.map((ed) => {
      const lead = ed.leadArticleId ? byId.get(ed.leadArticleId) ?? null : null;
      const featured = (Array.isArray(ed.featuredArticleIds) ? ed.featuredArticleIds : [])
        .map((id) => byId.get(id))
        .filter((a): a is PublicArticle => Boolean(a));
      return {
        id: ed.id,
        editionDate: ed.editionDate,
        region: ed.region,
        volumeLabel: ed.volumeLabel,
        marketSummary: ed.marketSummary,
        editorsNote: ed.editorsNote,
        leadArticle: lead,
        featuredArticles: featured,
      };
    });
  },
  ["public-epaper"],
  { revalidate: 120, tags: [CACHE_TAGS.epaper, CACHE_TAGS.articles] }
);

export const getStaticPagesMap = unstable_cache(
  async () => {
    const rows = await db.select().from(staticPages);
    const map: Record<
      string,
      { slug: string; eyebrow: string; title: string; introduction: string; sections: StaticPageSection[] }
    > = {};
    for (const r of rows) {
      map[r.slug] = {
        slug: r.slug,
        eyebrow: r.eyebrow,
        title: r.title,
        introduction: r.introduction,
        sections: Array.isArray(r.sections) ? r.sections : [],
      };
    }
    return map;
  },
  ["public-static-pages"],
  { revalidate: 300, tags: [CACHE_TAGS.pages] }
);

export async function searchPublishedArticles(opts: {
  q?: string;
  category?: string;
  format?: string;
  premiumOnly?: boolean;
  limit?: number;
}): Promise<PublicArticle[]> {
  const q = (opts.q ?? "").trim();
  const limit = Math.min(opts.limit ?? 30, 60);

  const conditions = [eq(articles.status, "published")];

  if (opts.category && opts.category !== "All") {
    const cats = await getCategories();
    const matched = cats.find(
      (c) =>
        c.slug.toLowerCase() === opts.category!.toLowerCase() ||
        c.short.toLowerCase() === opts.category!.toLowerCase()
    );
    if (matched) conditions.push(eq(articles.categoryId, matched.id));
  }

  if (opts.format && opts.format !== "all") {
    conditions.push(eq(articles.format, opts.format));
  }

  if (opts.premiumOnly) {
    conditions.push(eq(articles.isPremium, true));
  }

  if (q) {
    const likePattern = `%${q}%`;
    conditions.push(
      or(
        sql`to_tsvector('english', coalesce(${articles.title},'') || ' ' || coalesce(${articles.summary},'') || ' ' || coalesce(${articles.topic},'') || ' ' || coalesce(${articles.plainText},'')) @@ plainto_tsquery('english', ${q})`,
        sql`${articles.title} ILIKE ${likePattern}`,
        sql`${articles.summary} ILIKE ${likePattern}`,
        sql`${articles.topic} ILIKE ${likePattern}`
      )!
    );
  }

  const editorial = await fetchJoinedArticles(and(...conditions), limit);
  if (opts.premiumOnly || (opts.format && !["all", "news", "opinion"].includes(opts.format))) return editorial;

  const wireConditions = [];
  if (opts.format === "opinion") wireConditions.push(eq(newsWireItems.category, "Opinion"));
  if (opts.format === "news") wireConditions.push(sql`${newsWireItems.category} <> 'Opinion'`);
  if (opts.category && opts.category !== "All") {
    const desks = Object.entries(wireDesks).filter(([name, [slug]]) =>
      [name.toLowerCase(), slug].includes(opts.category!.toLowerCase())
    ).map(([name]) => name);
    if (!desks.length) return editorial;
    wireConditions.push(inArray(newsWireItems.category, desks));
  }
  if (q) {
    const searchable = sql`concat_ws(' ', ${newsWireItems.title}, ${newsWireItems.summary}, ${newsWireItems.category}, ${newsWireItems.source})`;
    wireConditions.push(sql`(to_tsvector('english', ${searchable}) @@ plainto_tsquery('english', ${q}) OR ${searchable} ILIKE ${"%" + q + "%"})`);
  }
  const rows = await db.select().from(newsWireItems).where(and(...wireConditions))
    .orderBy(desc(newsWireItems.publishedAt), desc(newsWireItems.id)).limit(limit);
  const briefs = rows.filter(row => !editorial.some(article => article.id === row.importedArticleId))
    .map(row => wireArticle({ ...row, publishedAtIso: row.publishedAt.toISOString() }));
  return [...editorial, ...briefs].sort((a,b) => b.publishedAtIso.localeCompare(a.publishedAtIso)).slice(0, limit);
}

export async function getArticlesByTagSlug(tagSlug: string): Promise<{
  tag: PublicTag | null;
  articles: PublicArticle[];
}> {
  const [tg] = await db.select().from(tags).where(eq(tags.slug, tagSlug)).limit(1);
  if (!tg) return { tag: null, articles: [] };

  const links = await db
    .select({ articleId: articleTags.articleId })
    .from(articleTags)
    .where(eq(articleTags.tagId, tg.id));

  const ids = links.map((l) => l.articleId);
  if (!ids.length) {
    return {
      tag: {
        id: tg.id,
        slug: tg.slug,
        name: tg.name,
        type: tg.type,
        tickerSymbol: tg.tickerSymbol,
        exchange: tg.exchange,
        description: tg.description,
      },
      articles: [],
    };
  }

  const list = await fetchJoinedArticles(
    and(eq(articles.status, "published"), inArray(articles.id, ids)),
    50
  );

  return {
    tag: {
      id: tg.id,
      slug: tg.slug,
      name: tg.name,
      type: tg.type,
      tickerSymbol: tg.tickerSymbol,
      exchange: tg.exchange,
      description: tg.description,
    },
    articles: list,
  };
}

export const getMacroIndicators = unstable_cache(
  async (): Promise<PublicMacroIndicator[]> => {
    const rows = await db
      .select()
      .from(macroIndicators)
      .orderBy(asc(macroIndicators.id));

    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      label: r.label,
      value: r.value,
      period: r.period,
      source: r.source,
      history: Array.isArray(r.history) ? r.history : [],
      updatedAtIso: r.updatedAt.toISOString(),
    }));
  },
  ["public-macro-indicators"],
  { revalidate: 3600, tags: [CACHE_TAGS.macro] }
);

export async function getWireStory(id: number) {
  const [story] = await db.select({
    title: newsWireItems.title,
    source: newsWireItems.source,
    summary: newsWireItems.summary,
    publishedAt: newsWireItems.publishedAt,
    articleSlug: articles.slug,
    url: newsWireItems.url,
    imageUrl: newsWireItems.imageUrl,
  }).from(newsWireItems).leftJoin(articles, and(
    eq(articles.id, newsWireItems.importedArticleId),
    eq(articles.status, "published"),
    or(isNull(articles.publishedAt), lte(articles.publishedAt, new Date()))
  )).where(eq(newsWireItems.id, id)).limit(1);
  return story;
}

export const getNewsWireItems = unstable_cache(
  async (limit = 40, sections?: string[]): Promise<PublicWireItem[]> => {
    const rows = await db
      .select()
      .from(newsWireItems)
      .where(sections?.length ? inArray(newsWireItems.category, sections) : undefined)
      .orderBy(desc(newsWireItems.publishedAt), desc(newsWireItems.id))
      .limit(limit);

    return rows.map((r) => ({
      id: r.id,
      source: r.source,
      category: r.category,
      title: r.title,
      summary: r.summary,
      url: r.url,
      imageUrl: r.imageUrl,
      publishedAtIso: r.publishedAt.toISOString(),
      importedArticleId: r.importedArticleId,
    }));
  },
  ["public-news-wire"],
  { revalidate: 120, tags: [CACHE_TAGS.wire] }
);

const wireDesks: Record<string, [string, string]> = {
  Opinion: ["opinion", photos.boardroom], Markets: ["markets", photos.markets], "Global Markets": ["world", photos.stocks],
  Corporate: ["corporate", photos.boardroom], World: ["world", photos.city],
  Technology: ["technology", photos.chip], Industries: ["industries", photos.factory],
  Startups: ["startups", photos.startup], "Economy & Business": ["economy", photos.business],
  "Monetary Policy": ["economy", photos.building], "Government Policy": ["economy", photos.parliament],
};

function wireArticle(item: PublicWireItem): PublicArticle {
    const [section, illustration] = wireDesks[item.category] ?? ["world", photos.city];
    return {
      id: -item.id, slug: `wire-${item.id}`, sourceUrl: item.url,
      title: item.title, summary: item.summary, kicker: item.category, format: item.category === "Opinion" ? "opinion" : "news",
      category: section, categoryName: item.category, categoryShort: item.category, topic: item.category,
      author: "", authorName: item.source, authorRole: "", authorImage: "", authorBio: "",
      image: item.imageUrl || illustration, imageAlt: item.imageUrl ? item.title : `${item.category} illustration`,
      imageCaption: null, imageCredit: item.imageUrl ? item.source : "Illustrative photograph",
      time: formatRelativeTime(item.publishedAtIso), publishedAtIso: item.publishedAtIso,
      updatedAtIso: item.publishedAtIso, readTime: 0, premium: false, isBreaking: false, isFeatured: false,
      edition: "both", correctionNote: null, contentBlocks: { type: "doc", content: [] },
      keyTakeaways: [], tags: [], viewCount: 0,
    };
}

export async function getFrontPageStories(): Promise<PublicArticle[]> {
  const [editorial, wire] = await Promise.all([getPublishedArticles(120), getNewsWireItems(300)]);
  const briefs = wire.filter(item => !editorial.some(a => a.id === item.importedArticleId)).map(wireArticle);
  return [...editorial, ...briefs].sort((a,b) => b.publishedAtIso.localeCompare(a.publishedAtIso));
}
