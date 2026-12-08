import { db, categories, tags } from "@/db";
import { slugify } from "@/lib/utils";

const CATEGORY_RULES: Array<{ slug: string; topic: string; keywords: string[] }> = [
  {
    slug: "markets",
    topic: "Markets",
    keywords: ["nifty", "sensex", "sebi", "stock", "equity", "bond", "yield", "ipo", "exchange", "forex", "rupee", "rbi", "monetary policy", "repo rate", "liquidity"],
  },
  {
    slug: "economy",
    topic: "Economy & Policy",
    keywords: ["gdp", "inflation", "cpi", "wpi", "fiscal", "budget", "gst", "tax", "export", "import", "trade", "commerce", "ministry of finance", "employment", "msme", "infrastructure", "railways", "highway", "power", "petroleum"],
  },
  {
    slug: "companies",
    topic: "Corporate",
    keywords: ["company", "corporate", "merger", "acquisition", "earnings", "revenue", "profit", "quarterly", "board", "ceo", "dividend", "manufacturing", "plant", "tata", "reliance", "infosys", "hdfc"],
  },
  {
    slug: "technology",
    topic: "Technology",
    keywords: ["ai", "artificial intelligence", "semiconductor", "meity", "software", "cloud", "cyber", "digital", "5g", "telecom", "startup", "fintech", "upi", "data center"],
  },
  {
    slug: "opinion",
    topic: "Policy Brief",
    keywords: ["outlook", "editorial", "commentary", "perspective"],
  },
];

export async function categorizeAndTagArticle(params: {
  title: string;
  summary: string;
  plainText: string;
  categoryHint?: string | null;
  defaultCategoryId?: number | null;
}): Promise<{
  categoryId: number;
  categorySlug: string;
  categoryName: string;
  topic: string;
  tagIds: number[];
  tagNames: string[];
}> {
  const allCats = await db.select().from(categories);
  const haystack = `${params.title} ${params.summary} ${params.plainText.slice(0, 1200)}`.toLowerCase();

  let matchedSlug: string | null = null;
  let matchedTopic = "Business";
  let bestScore = 0;

  for (const rule of CATEGORY_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (haystack.includes(kw)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      matchedSlug = rule.slug;
      matchedTopic = rule.topic;
    }
  }

  let selectedCat =
    (matchedSlug && allCats.find((c) => c.slug === matchedSlug)) ||
    (params.categoryHint && allCats.find((c) => c.slug === params.categoryHint)) ||
    (params.defaultCategoryId && allCats.find((c) => c.id === params.defaultCategoryId)) ||
    allCats.find((c) => c.slug === "economy") ||
    allCats[0];

  if (!selectedCat) {
    throw new Error("No categories found in database.");
  }

  // Match existing tags; create only well-formed topic tags if needed (bounded to 4 tags)
  const existingTags = await db.select().from(tags);
  const matchedTags: Array<{ id: number; name: string }> = [];

  for (const t of existingTags) {
    if (haystack.includes(t.name.toLowerCase()) || (t.tickerSymbol && haystack.includes(t.tickerSymbol.toLowerCase()))) {
      matchedTags.push({ id: t.id, name: t.name });
      if (matchedTags.length >= 4) break;
    }
  }

  if (matchedTags.length === 0) {
    const candidateTagName = matchedTopic;
    const tagSlug = slugify(candidateTagName);
    const existing = existingTags.find((t) => t.slug === tagSlug);
    if (existing) {
      matchedTags.push({ id: existing.id, name: existing.name });
    } else if (tagSlug) {
      const [inserted] = await db
        .insert(tags)
        .values({ slug: tagSlug, name: candidateTagName, type: "topic" })
        .onConflictDoNothing({ target: tags.slug })
        .returning({ id: tags.id, name: tags.name });
      if (inserted) matchedTags.push(inserted);
    }
  }

  return {
    categoryId: selectedCat.id,
    categorySlug: selectedCat.slug,
    categoryName: selectedCat.name,
    topic: matchedTopic,
    tagIds: matchedTags.map((t) => t.id),
    tagNames: matchedTags.map((t) => t.name),
  };
}
