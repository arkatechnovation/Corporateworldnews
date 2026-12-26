import {
  pgTable,
  serial,
  varchar,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  doublePrecision,
  primaryKey,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import type {
  ArticleContentDoc,
  StaticPageSection,
  SparklinePoint,
  LiveHighlight,
} from "@/lib/types";

export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 254 }).notNull().unique(),
  source: varchar("source", { length: 32 }).notNull().default("newsletter"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [index("newsletter_subscribers_created_idx").on(table.createdAt)]);

export const contactRateLimits = pgTable("contact_rate_limits", {
  key: varchar("key", { length: 64 }).primaryKey(),
  attempts: integer("attempts").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (table) => [index("contact_limits_expiry_idx").on(table.expiresAt)]);

export const contactMessages = pgTable("contact_messages", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 254 }).notNull(),
  subject: varchar("subject", { length: 120 }).notNull(),
  message: text("message").notNull(),
  status: varchar("status", { length: 24 }).notNull().default("new"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [index("contact_messages_created_idx").on(table.createdAt), index("contact_messages_status_created_idx").on(table.status, table.createdAt)]);

export const staffUsers = pgTable("staff_users", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 254 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: varchar("role", { length: 32 }).notNull().default("editor"),
  menuAccess: jsonb("menu_access").$type<string[] | null>(),
  avatarUrl: text("avatar_url"),
  isActive: boolean("is_active").notNull().default(true),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const authors = pgTable("authors", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  roleTitle: varchar("role_title", { length: 160 }).notNull(),
  bio: text("bio").notNull(),
  image: text("image").notNull(),
  email: varchar("email", { length: 254 }),
  twitterHandle: varchar("twitter_handle", { length: 80 }),
  linkedinUrl: text("linkedin_url"),
  staffUserId: integer("staff_user_id").references(() => staffUsers.id, { onDelete: "set null" }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 80 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  shortName: varchar("short_name", { length: 60 }).notNull(),
  description: text("description").notNull(),
  topics: jsonb("topics").$type<string[]>().notNull().default([]),
  navOrder: integer("nav_order").notNull().default(0),
  showInMainNav: boolean("show_in_main_nav").notNull().default(true),
  showInSubNav: boolean("show_in_sub_nav").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const tags = pgTable("tags", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  type: varchar("type", { length: 24 }).notNull().default("topic"),
  tickerSymbol: varchar("ticker_symbol", { length: 32 }),
  exchange: varchar("exchange", { length: 16 }),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const mediaAssets = pgTable("media_assets", {
  id: serial("id").primaryKey(),
  url: text("url").notNull(),
  storageKey: text("storage_key"),
  filename: varchar("filename", { length: 255 }).notNull(),
  mimeType: varchar("mime_type", { length: 100 }).notNull().default("image/jpeg"),
  width: integer("width"),
  height: integer("height"),
  altText: text("alt_text").notNull().default(""),
  caption: text("caption"),
  credit: varchar("credit", { length: 180 }),
  focalPoint: varchar("focal_point", { length: 32 }).notNull().default("50% 50%"),
  sourceType: varchar("source_type", { length: 24 }).notNull().default("pexels"),
  uploadedBy: integer("uploaded_by").references(() => staffUsers.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [index("media_assets_created_idx").on(table.createdAt)]);

export const articles = pgTable(
  "articles",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 220 }).notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    kicker: varchar("kicker", { length: 120 }),
    format: varchar("format", { length: 24 }).notNull().default("news"),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    topic: varchar("topic", { length: 100 }).notNull(),
    authorId: integer("author_id")
      .notNull()
      .references(() => authors.id, { onDelete: "restrict" }),
    mediaId: integer("media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    imageUrl: text("image_url").notNull(),
    imageAlt: text("image_alt").notNull(),
    imageCaption: text("image_caption"),
    imageCredit: varchar("image_credit", { length: 180 }),
    contentBlocks: jsonb("content_blocks").$type<ArticleContentDoc>().notNull(),
    keyTakeaways: jsonb("key_takeaways").$type<string[]>().notNull().default([]),
    plainText: text("plain_text").notNull().default(""),
    readTime: integer("read_time").notNull().default(4),
    status: varchar("status", { length: 24 }).notNull().default("draft"),
    edition: varchar("edition", { length: 16 }).notNull().default("both"),
    isPremium: boolean("is_premium").notNull().default(false),
    isBreaking: boolean("is_breaking").notNull().default(false),
    isFeatured: boolean("is_featured").notNull().default(false),
    publishedAt: timestamp("published_at"),
    scheduledFor: timestamp("scheduled_for"),
    correctionNote: text("correction_note"),
    seoTitle: varchar("seo_title", { length: 200 }),
    seoDescription: text("seo_description"),
    viewCount: integer("view_count").notNull().default(0),
    updatedBy: integer("updated_by").references(() => staffUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("articles_status_published_idx").on(table.status, table.publishedAt),
    index("articles_category_status_idx").on(table.categoryId, table.status, table.publishedAt),
    index("articles_author_status_idx").on(table.authorId, table.status, table.publishedAt),
    index("articles_updated_id_idx").on(table.updatedAt, table.id),
    index("articles_status_updated_id_idx").on(table.status, table.updatedAt, table.id),
    index("articles_status_scheduled_idx").on(table.status, table.scheduledFor),
  ]
);

export const articleTags = pgTable(
  "article_tags",
  {
    articleId: integer("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    tagId: integer("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.articleId, table.tagId] }), index("article_tags_tag_article_idx").on(table.tagId, table.articleId)]
);

export const articleRevisions = pgTable(
  "article_revisions",
  {
    id: serial("id").primaryKey(),
    articleId: integer("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    editorId: integer("editor_id").references(() => staffUsers.id, { onDelete: "set null" }),
    editorName: varchar("editor_name", { length: 120 }).notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    contentBlocks: jsonb("content_blocks").$type<ArticleContentDoc>().notNull(),
    changeSummary: varchar("change_summary", { length: 240 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("article_revisions_article_idx").on(table.articleId, table.createdAt)]
);

export const articleLocks = pgTable("article_locks", {
  articleId: integer("article_id")
    .primaryKey()
    .references(() => articles.id, { onDelete: "cascade" }),
  staffUserId: integer("staff_user_id")
    .notNull()
    .references(() => staffUsers.id, { onDelete: "cascade" }),
  staffName: varchar("staff_name", { length: 120 }).notNull(),
  lockedAt: timestamp("locked_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
});

export const slugRedirects = pgTable("slug_redirects", {
  oldSlug: varchar("old_slug", { length: 220 }).primaryKey(),
  newSlug: varchar("new_slug", { length: 220 }).notNull(),
  articleId: integer("article_id")
    .notNull()
    .references(() => articles.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const homepageSlots = pgTable(
  "homepage_slots",
  {
    id: serial("id").primaryKey(),
    edition: varchar("edition", { length: 16 }).notNull().default("india"),
    zone: varchar("zone", { length: 48 }).notNull(),
    position: integer("position").notNull().default(0),
    articleId: integer("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    customHeadline: text("custom_headline"),
    customSummary: text("custom_summary"),
    expiresAt: timestamp("expires_at"),
    updatedBy: integer("updated_by").references(() => staffUsers.id, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("homepage_slots_zone_pos_idx").on(table.edition, table.zone, table.position), index("homepage_slots_article_idx").on(table.articleId)]
);

export const breakingAlerts = pgTable("breaking_alerts", {
  id: serial("id").primaryKey(),
  label: varchar("label", { length: 32 }).notNull().default("BREAKING NEWS"),
  headline: text("headline").notNull(),
  targetUrl: text("target_url"),
  articleId: integer("article_id").references(() => articles.id, { onDelete: "set null" }),
  priority: integer("priority").notNull().default(1),
  isActive: boolean("is_active").notNull().default(true),
  startsAt: timestamp("starts_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at"),
  createdBy: integer("created_by").references(() => staffUsers.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [index("breaking_alerts_active_priority_idx").on(table.isActive, table.priority, table.updatedAt)]);

export const liveBlogs = pgTable("live_blogs", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 200 }).notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
  imageUrl: text("image_url"),
  status: varchar("status", { length: 16 }).notNull().default("live"),
  pinnedHighlights: jsonb("pinned_highlights").$type<LiveHighlight[]>().notNull().default([]),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  endedAt: timestamp("ended_at"),
  createdBy: integer("created_by").references(() => staffUsers.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [index("live_blogs_status_started_idx").on(table.status, table.startedAt)]);

export const liveBlogEntries = pgTable(
  "live_blog_entries",
  {
    id: serial("id").primaryKey(),
    liveBlogId: integer("live_blog_id")
      .notNull()
      .references(() => liveBlogs.id, { onDelete: "cascade" }),
    authorId: integer("author_id").references(() => authors.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    bodyText: text("body_text").notNull(),
    imageUrl: text("image_url"),
    isPinned: boolean("is_pinned").notNull().default(false),
    publishedAt: timestamp("published_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("live_blog_entries_blog_pub_idx").on(table.liveBlogId, table.publishedAt)]
);

export const marketInstruments = pgTable(
  "market_instruments",
  {
    id: serial("id").primaryKey(),
    symbol: varchar("symbol", { length: 40 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    group: varchar("group", { length: 24 }).notNull(),
    price: varchar("price", { length: 40 }).notNull(),
    numericPrice: doublePrecision("numeric_price").notNull().default(0),
    changePct: varchar("change_pct", { length: 24 }).notNull(),
    changeAbs: varchar("change_abs", { length: 24 }),
    isUp: boolean("is_up").notNull().default(true),
    sparklinePoints: jsonb("sparkline_points").$type<SparklinePoint[]>().notNull().default([]),
    yahooTicker: varchar("yahoo_ticker", { length: 40 }),
    displayOrder: integer("display_order").notNull().default(0),
    manualOverride: boolean("manual_override").notNull().default(false),
    source: varchar("source", { length: 24 }).notNull().default("auto"),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("market_instruments_group_order_idx").on(table.group, table.displayOrder)]
);

export const macroIndicators = pgTable("macro_indicators", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 40 }).notNull().unique(),
  label: varchar("label", { length: 120 }).notNull(),
  value: varchar("value", { length: 40 }).notNull(),
  period: varchar("period", { length: 32 }).notNull(),
  source: varchar("source", { length: 64 }).notNull(),
  history: jsonb("history").$type<Array<{ label: string; value: number }>>().notNull().default([]),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const newsWireItems = pgTable(
  "news_wire_items",
  {
    id: serial("id").primaryKey(),
    source: varchar("source", { length: 40 }).notNull(),
    category: varchar("category", { length: 60 }).notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    url: text("url").notNull().unique(),
    imageUrl: text("image_url"),
    publishedAt: timestamp("published_at").defaultNow().notNull(),
    importedArticleId: integer("imported_article_id").references(() => articles.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("news_wire_published_idx").on(table.publishedAt)]
);

export const epaperEditions = pgTable(
  "epaper_editions",
  {
    id: serial("id").primaryKey(),
    editionDate: varchar("edition_date", { length: 10 }).notNull(),
    region: varchar("region", { length: 16 }).notNull().default("india"),
    volumeLabel: varchar("volume_label", { length: 120 }).notNull(),
    status: varchar("status", { length: 16 }).notNull().default("published"),
    leadArticleId: integer("lead_article_id").references(() => articles.id, { onDelete: "set null" }),
    featuredArticleIds: jsonb("featured_article_ids").$type<number[]>().notNull().default([]),
    marketSummary: text("market_summary").notNull(),
    editorsNote: text("editors_note").notNull(),
    publishedAt: timestamp("published_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("epaper_editions_date_region_idx").on(table.editionDate, table.region)]
);

export const staticPages = pgTable("static_pages", {
  slug: varchar("slug", { length: 80 }).primaryKey(),
  eyebrow: varchar("eyebrow", { length: 120 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  introduction: text("introduction").notNull(),
  sections: jsonb("sections").$type<StaticPageSection[]>().notNull().default([]),
  updatedBy: integer("updated_by").references(() => staffUsers.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const readers = pgTable("readers", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 254 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  tier: varchar("tier", { length: 24 }).notNull().default("free"),
  edition: varchar("edition", { length: 16 }).notNull().default("India"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  lastSeenAt: timestamp("last_seen_at").defaultNow().notNull(),
});

export const readerBookmarks = pgTable(
  "reader_bookmarks",
  {
    readerId: integer("reader_id")
      .notNull()
      .references(() => readers.id, { onDelete: "cascade" }),
    articleId: integer("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.readerId, table.articleId] }), index("reader_bookmarks_article_idx").on(table.articleId)]
);

export const adminAuditLogs = pgTable(
  "admin_audit_logs",
  {
    id: serial("id").primaryKey(),
    staffUserId: integer("staff_user_id").references(() => staffUsers.id, { onDelete: "set null" }),
    staffName: varchar("staff_name", { length: 120 }).notNull(),
    action: varchar("action", { length: 80 }).notNull(),
    entityType: varchar("entity_type", { length: 48 }).notNull(),
    entityId: varchar("entity_id", { length: 64 }),
    details: jsonb("details").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("admin_audit_logs_created_idx").on(table.createdAt)]
);

export const videoStories = pgTable("video_stories", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 200 }).notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  category: varchar("category", { length: 60 }).notNull().default("Markets"),
  videoUrl: text("video_url"),
  posterUrl: text("poster_url").notNull(),
  durationLabel: varchar("duration_label", { length: 24 }).notNull().default("0:45"),
  slides: jsonb("slides")
    .$type<Array<{ headline: string; caption: string; imageUrl?: string }>>()
    .notNull()
    .default([]),
  articleSlug: varchar("article_slug", { length: 220 }),
  isPublished: boolean("is_published").notNull().default(true),
  publishedAt: timestamp("published_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const podcastEpisodes = pgTable("podcast_episodes", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 200 }).notNull().unique(),
  title: text("title").notNull(),
  showName: varchar("show_name", { length: 120 }).notNull().default("Morning Market Brief"),
  hostName: varchar("host_name", { length: 120 }).notNull().default("Corporate News Desk"),
  summary: text("summary").notNull(),
  audioUrl: text("audio_url").notNull(),
  coverUrl: text("cover_url").notNull(),
  durationSeconds: integer("duration_seconds").notNull().default(420),
  durationLabel: varchar("duration_label", { length: 24 }).notNull().default("07:00"),
  episodeNumber: integer("episode_number").notNull().default(1),
  isPublished: boolean("is_published").notNull().default(true),
  publishedAt: timestamp("published_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
