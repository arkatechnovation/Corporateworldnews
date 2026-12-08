export type TiptapMark = {
  type: string;
  attrs?: Record<string, unknown>;
};

export type TiptapNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  text?: string;
  marks?: TiptapMark[];
};

export type ArticleContentDoc = {
  type: "doc";
  content: TiptapNode[];
};

export type StaticPageSection = {
  title: string;
  text: string;
};

export type SparklinePoint = {
  time: string;
  value: number;
};

export type LiveHighlight = {
  id: string;
  text: string;
  time: string;
};

export type StaffRole = "super_admin" | "managing_editor" | "editor" | "reporter" | "market_ops";
export type ArticleStatus = "draft" | "in_review" | "scheduled" | "published" | "archived";
export type ArticleFormat = "news" | "analysis" | "explainer" | "interview" | "opinion" | "brief";
export type EditionScope = "india" | "global" | "both";
export type MarketGroup = "index" | "gainer" | "loser" | "active" | "commodity" | "currency";

export type PublicCategory = {
  id: number;
  slug: string;
  name: string;
  short: string;
  description: string;
  topics: string[];
  navOrder: number;
  showInMainNav: boolean;
  showInSubNav: boolean;
};

export type PublicAuthor = {
  id: number;
  slug: string;
  name: string;
  role: string;
  bio: string;
  image: string;
  email: string | null;
  twitterHandle: string | null;
  linkedinUrl: string | null;
};

export type PublicTag = {
  id: number;
  slug: string;
  name: string;
  type: string;
  tickerSymbol: string | null;
  exchange: string | null;
  description: string | null;
};

export type PublicArticle = {
  sourceUrl?: string;
  id: number;
  slug: string;
  title: string;
  summary: string;
  kicker: string | null;
  format: ArticleFormat;
  category: string;
  categoryName: string;
  categoryShort: string;
  topic: string;
  author: string;
  authorName: string;
  authorRole: string;
  authorImage: string;
  authorBio: string;
  image: string;
  imageAlt: string;
  imageCaption: string | null;
  imageCredit: string | null;
  time: string;
  publishedAtIso: string;
  updatedAtIso: string;
  readTime: number;
  premium: boolean;
  isBreaking: boolean;
  isFeatured: boolean;
  edition: EditionScope;
  correctionNote: string | null;
  contentBlocks: ArticleContentDoc;
  keyTakeaways: string[];
  tags: PublicTag[];
  viewCount: number;
  sourceName?: string | null;
  canonicalSourceUrl?: string | null;
  attributionText?: string | null;
  contentOrigin?: string | null;
  publishingMode?: string | null;
  licenseMetadata?: Record<string, unknown> | null;
  originalPublishedAtIso?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoCanonicalUrl?: string | null;
};

export type PublicBreakingAlert = {
  id: number;
  label: string;
  headline: string;
  targetUrl: string | null;
  priority: number;
  startsAtIso: string;
};

export type PublicMarketInstrument = {
  id: number;
  symbol: string;
  name: string;
  group: MarketGroup;
  price: string;
  numericPrice: number;
  changePct: string;
  changeAbs: string | null;
  up: boolean;
  sparklinePoints: SparklinePoint[];
  updatedAtIso: string;
};

export type PublicLiveBlog = {
  id: number;
  slug: string;
  title: string;
  summary: string;
  categorySlug: string | null;
  categoryName: string | null;
  imageUrl: string | null;
  status: string;
  pinnedHighlights: LiveHighlight[];
  startedAtIso: string;
  updatedAtIso: string;
  entries: Array<{
    id: number;
    title: string;
    bodyText: string;
    imageUrl: string | null;
    isPinned: boolean;
    publishedAtIso: string;
    authorName: string;
    authorSlug: string;
    authorImage: string;
  }>;
};

export type PublicEpaper = {
  id: number;
  editionDate: string;
  region: string;
  volumeLabel: string;
  marketSummary: string;
  editorsNote: string;
  leadArticle: PublicArticle | null;
  featuredArticles: PublicArticle[];
};

export type PublicMacroIndicator = {
  id: number;
  code: string;
  label: string;
  value: string;
  period: string;
  source: string;
  history: Array<{ label: string; value: number }>;
  updatedAtIso: string;
};

export type PublicWireItem = {
  id: number;
  source: string;
  category: string;
  title: string;
  summary: string;
  url: string;
  imageUrl: string | null;
  publishedAtIso: string;
  importedArticleId: number | null;
};
