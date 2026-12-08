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
    seoCanonicalUrl: text("seo_canonical_url"),
    ogTitle: varchar("og_title", { length: 200 }),
    ogDescription: text("og_description"),
    ogImageUrl: text("og_image_url"),
    sourceId: integer("source_id").references(() => newsSources.id),
    canonicalSourceUrl: text("canonical_source_url"),
    sourceArticleId: varchar("source_article_id", { length: 255 }),
    sourceName: varchar("source_name", { length: 160 }),
    originalPublishedAt: timestamp("original_published_at"),
    discoveredAt: timestamp("discovered_at"),
    importedAt: timestamp("imported_at"),
    contentHash: varchar("content_hash", { length: 64 }),
    headlineHash: varchar("headline_hash", { length: 64 }),
    language: varchar("language", { length: 16 }).notNull().default("en"),
    contentOrigin: varchar("content_origin", { length: 40 }).notNull().default("editorial"),
    publishingMode: varchar("publishing_mode", { length: 40 }).notNull().default("FULL_CONTENT"),
    attributionText: text("attribution_text"),
    licenseMetadata: jsonb("license_metadata").$type<Record<string, unknown> | null>(),
    complianceStatus: varchar("compliance_status", { length: 32 }).notNull().default("verified"),
    qualityStatus: varchar("quality_status", { length: 32 }).notNull().default("verified"),
    verificationEvidence: jsonb("verification_evidence").$type<Record<string, unknown> | null>(),
    imageRightsMetadata: jsonb("image_rights_metadata").$type<Record<string, unknown> | null>(),
    automationStatus: varchar("automation_status", { length: 32 }).notNull().default("manual"),
    correctionHistory: jsonb("correction_history").$type<Array<{ at: string; summary: string; contentHash?: string }>>().notNull().default([]),
    eventClusterId: integer("event_cluster_id").references(() => eventClusters.id),
    viewCount: integer("view_count").notNull().default(0),
    updatedBy: integer("updated_by").references(() => staffUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("articles_source_external_idx").on(table.sourceId, table.sourceArticleId),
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
    sourceId: integer("source_id").references(() => newsSources.id),
    contentHash: varchar("content_hash", { length: 64 }),
    headlineHash: varchar("headline_hash", { length: 64 }),
    complianceStatus: varchar("compliance_status", { length: 32 }).notNull().default("link_only"),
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

// ============================================================================
// Autonomous News Engine & Copyright Compliance Tables
// ============================================================================

export const newsSources = pgTable(
  "news_sources",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 160 }).notNull(),
    slug: varchar("slug", { length: 80 }).notNull().unique(),
    website: text("website").notNull(),
    feedUrl: text("feed_url"),
    apiEndpoint: text("api_endpoint"),
    sourceType: varchar("source_type", { length: 40 }).notNull().default("rss"),
    description: text("description").notNull().default(""),
    defaultCategoryId: integer("default_category_id").references(() => categories.id, { onDelete: "set null" }),
    copyrightPolicyUrl: text("copyright_policy_url"),
    licenseType: varchar("license_type", { length: 80 }).notNull().default("UNKNOWN"),
    commercialUseStatus: varchar("commercial_use_status", { length: 24 }).notNull().default("UNKNOWN"),
    fullContentStatus: varchar("full_content_status", { length: 24 }).notNull().default("UNKNOWN"),
    modificationStatus: varchar("modification_status", { length: 24 }).notNull().default("UNKNOWN"),
    attributionRequired: boolean("attribution_required").notNull().default(true),
    attributionTemplate: text("attribution_template"),
    sourceLinkStatus: varchar("source_link_status", { length: 24 }).notNull().default("ALLOWED"),
    automatedAccessStatus: varchar("automated_access_status", { length: 24 }).notNull().default("UNKNOWN"),
    cachingStatus: varchar("caching_status", { length: 24 }).notNull().default("UNKNOWN"),
    thirdPartyContentStatus: varchar("third_party_content_status", { length: 24 }).notNull().default("PROHIBITED"),
    permissionStatus: varchar("permission_status", { length: 24 }).notNull().default("UNKNOWN"),
    permissionEvidence: text("permission_evidence"),
    permissionGrantedAt: timestamp("permission_granted_at"),
    permissionExpiresAt: timestamp("permission_expires_at"),
    policyVerifiedAt: timestamp("policy_verified_at"),
    policyContentHash: varchar("policy_content_hash", { length: 64 }),
    policyVerificationNotes: text("policy_verification_notes"),
    publishingMode: varchar("publishing_mode", { length: 40 }).notNull().default("LINK_ONLY"),
    autoImportEnabled: boolean("auto_import_enabled").notNull().default(false),
    autoPublishEnabled: boolean("auto_publish_enabled").notNull().default(false),
    isEnabled: boolean("is_enabled").notNull().default(false),
    fetchIntervalMinutes: integer("fetch_interval_minutes").notNull().default(15),
    maximumArticlesPerRun: integer("maximum_articles_per_run").notNull().default(30),
    requestTimeoutMs: integer("request_timeout_ms").notNull().default(20000),
    priority: integer("priority").notNull().default(50),
    lastFetchedAt: timestamp("last_fetched_at"),
    lastSuccessfulFetchAt: timestamp("last_successful_fetch_at"),
    nextFetchAt: timestamp("next_fetch_at"),
    consecutiveFailures: integer("consecutive_failures").notNull().default(0),
    circuitOpenUntil: timestamp("circuit_open_until"),
    lastError: text("last_error"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("news_sources_enabled_next_idx").on(table.isEnabled, table.nextFetchAt),
    index("news_sources_permission_idx").on(table.permissionStatus, table.publishingMode),
  ]
);

export const sourcePolicySnapshots = pgTable(
  "source_policy_snapshots",
  {
    id: serial("id").primaryKey(),
    sourceId: integer("source_id")
      .notNull()
      .references(() => newsSources.id, { onDelete: "cascade" }),
    policyUrl: text("policy_url").notNull(),
    httpStatus: integer("http_status"),
    contentHash: varchar("content_hash", { length: 64 }),
    snippet: text("snippet"),
    changed: boolean("changed").notNull().default(false),
    notes: text("notes"),
    checkedAt: timestamp("checked_at").defaultNow().notNull(),
  },
  (table) => [index("source_policy_snapshots_source_idx").on(table.sourceId, table.checkedAt)]
);

export const eventClusters = pgTable(
  "event_clusters",
  {
    id: serial("id").primaryKey(),
    clusterKey: varchar("cluster_key", { length: 128 }).notNull().unique(),
    topic: varchar("topic", { length: 120 }).notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    primaryCategorySlug: varchar("primary_category_slug", { length: 80 }),
    sourceCount: integer("source_count").notNull().default(1),
    articleCount: integer("article_count").notNull().default(0),
    firstSeenAt: timestamp("first_seen_at").defaultNow().notNull(),
    lastSeenAt: timestamp("last_seen_at").defaultNow().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("event_clusters_last_seen_idx").on(table.lastSeenAt)]
);

export const discoveredItems = pgTable(
  "discovered_items",
  {
    id: serial("id").primaryKey(),
    sourceId: integer("source_id")
      .notNull()
      .references(() => newsSources.id, { onDelete: "cascade" }),
    externalId: varchar("external_id", { length: 255 }),
    canonicalUrl: text("canonical_url").notNull(),
    urlHash: varchar("url_hash", { length: 64 }).notNull(),
    headline: text("headline").notNull(),
    headlineHash: varchar("headline_hash", { length: 64 }).notNull(),
    contentHash: varchar("content_hash", { length: 64 }),
    rawSummary: text("raw_summary").notNull().default(""),
    rawPayload: jsonb("raw_payload").$type<Record<string, unknown> | null>(),
    rawImageUrl: text("raw_image_url"),
    language: varchar("language", { length: 16 }).notNull().default("en"),
    publishedAt: timestamp("published_at"),
    discoveredAt: timestamp("discovered_at").defaultNow().notNull(),
    stage: varchar("stage", { length: 32 }).notNull().default("DISCOVERED"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    nextRetryAt: timestamp("next_retry_at"),
    leaseOwner: varchar("lease_owner", { length: 120 }),
    leaseExpiresAt: timestamp("lease_expires_at"),
    heartbeatAt: timestamp("heartbeat_at"),
    errorCode: varchar("error_code", { length: 64 }),
    errorMessage: text("error_message"),
    isPermanentError: boolean("is_permanent_error").notNull().default(false),
    complianceResult: jsonb("compliance_result").$type<Record<string, unknown> | null>(),
    qualityResult: jsonb("quality_result").$type<Record<string, unknown> | null>(),
    publishedArticleId: integer("published_article_id").references(() => articles.id, { onDelete: "set null" }),
    eventClusterId: integer("event_cluster_id").references(() => eventClusters.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("discovered_items_url_hash_idx").on(table.urlHash),
    index("discovered_items_stage_retry_idx").on(table.stage, table.nextRetryAt),
    index("discovered_items_lease_idx").on(table.stage, table.leaseExpiresAt),
    index("discovered_items_source_stage_idx").on(table.sourceId, table.stage),
    index("discovered_items_headline_hash_idx").on(table.headlineHash),
  ]
);

export const importJobs = pgTable(
  "import_jobs",
  {
    id: serial("id").primaryKey(),
    sourceId: integer("source_id").references(() => newsSources.id, { onDelete: "set null" }),
    jobType: varchar("job_type", { length: 40 }).notNull().default("source_sync"),
    status: varchar("status", { length: 32 }).notNull().default("running"),
    startedAt: timestamp("started_at").defaultNow().notNull(),
    finishedAt: timestamp("finished_at"),
    durationMs: integer("duration_ms"),
    discoveredCount: integer("discovered_count").notNull().default(0),
    validCount: integer("valid_count").notNull().default(0),
    duplicateCount: integer("duplicate_count").notNull().default(0),
    blockedCount: integer("blocked_count").notNull().default(0),
    quarantinedCount: integer("quarantined_count").notNull().default(0),
    publishedCount: integer("published_count").notNull().default(0),
    errorCode: varchar("error_code", { length: 64 }),
    errorMessage: text("error_message"),
    metadata: jsonb("metadata").$type<Record<string, unknown> | null>(),
  },
  (table) => [index("import_jobs_source_started_idx").on(table.sourceId, table.startedAt)]
);

export const imageLicenses = pgTable(
  "image_licenses",
  {
    id: serial("id").primaryKey(),
    url: text("url").notNull(),
    urlHash: varchar("url_hash", { length: 64 }).notNull().unique(),
    imageHash: varchar("image_hash", { length: 64 }),
    localPath: text("local_path"),
    sourceName: varchar("source_name", { length: 160 }).notNull(),
    creator: varchar("creator", { length: 160 }),
    licenseType: varchar("license_type", { length: 80 }).notNull(),
    licenseUrl: text("license_url"),
    commercialUseStatus: varchar("commercial_use_status", { length: 24 }).notNull().default("UNKNOWN"),
    modificationStatus: varchar("modification_status", { length: 24 }).notNull().default("UNKNOWN"),
    attributionText: text("attribution_text"),
    rightsVerifiedAt: timestamp("rights_verified_at"),
    permissionEvidence: text("permission_evidence"),
    mediaAssetId: integer("media_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("image_licenses_hash_idx").on(table.imageHash)]
);

export const governmentDatasets = pgTable(
  "government_datasets",
  {
    id: serial("id").primaryKey(),
    sourceId: integer("source_id").references(() => newsSources.id, { onDelete: "set null" }),
    datasetId: varchar("dataset_id", { length: 120 }).notNull().unique(),
    slug: varchar("slug", { length: 120 }).notNull().unique(),
    name: varchar("name", { length: 240 }).notNull(),
    department: varchar("department", { length: 200 }).notNull(),
    categorySlug: varchar("category_slug", { length: 80 }).notNull().default("economy"),
    datasetUrl: text("dataset_url").notNull(),
    licenseName: varchar("license_name", { length: 120 }).notNull().default("Government Open Data Licence - India"),
    licenseUrl: text("license_url").notNull().default("https://data.gov.in/Godl"),
    version: varchar("version", { length: 40 }),
    lastDataHash: varchar("last_data_hash", { length: 64 }),
    lastUpdatedAt: timestamp("last_updated_at"),
    lastSyncedAt: timestamp("last_synced_at"),
    isEnabled: boolean("is_enabled").notNull().default(true),
    metadata: jsonb("metadata").$type<Record<string, unknown> | null>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  }
);

export const datasetObservations = pgTable(
  "dataset_observations",
  {
    id: serial("id").primaryKey(),
    datasetId: integer("dataset_id")
      .notNull()
      .references(() => governmentDatasets.id, { onDelete: "cascade" }),
    period: varchar("period", { length: 64 }).notNull(),
    metricKey: varchar("metric_key", { length: 120 }).notNull(),
    metricLabel: varchar("metric_label", { length: 200 }).notNull(),
    numericValue: doublePrecision("numeric_value").notNull(),
    unit: varchar("unit", { length: 40 }).notNull().default("%"),
    rawRecord: jsonb("raw_record").$type<Record<string, unknown> | null>(),
    observedAt: timestamp("observed_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("dataset_obs_unique_idx").on(table.datasetId, table.period, table.metricKey),
  ]
);

export const aiUsageLogs = pgTable(
  "ai_usage_logs",
  {
    id: serial("id").primaryKey(),
    provider: varchar("provider", { length: 64 }).notNull(),
    model: varchar("model", { length: 120 }).notNull(),
    operation: varchar("operation", { length: 64 }).notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    estimatedCostUsd: doublePrecision("estimated_cost_usd").notNull().default(0),
    cached: boolean("cached").notNull().default(false),
    articleId: integer("article_id").references(() => articles.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("ai_usage_logs_created_idx").on(table.createdAt)]
);

export const automationSettings = pgTable("automation_settings", {
  key: varchar("key", { length: 80 }).primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedBy: integer("updated_by").references(() => staffUsers.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const workerHeartbeats = pgTable("worker_heartbeats", {
  workerId: varchar("worker_id", { length: 120 }).primaryKey(),
  hostname: varchar("hostname", { length: 160 }).notNull(),
  pid: integer("pid").notNull(),
  status: varchar("status", { length: 32 }).notNull().default("running"),
  activeJobs: integer("active_jobs").notNull().default(0),
  lastHeartbeatAt: timestamp("last_heartbeat_at").defaultNow().notNull(),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown> | null>(),
});
