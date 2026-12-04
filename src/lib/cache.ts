import { revalidatePath, revalidateTag } from "next/cache";

export const CACHE_TAGS = {
  home: "home",
  articles: "articles",
  article: (slug: string) => `article:${slug}`,
  categories: "categories",
  category: (slug: string) => `category:${slug}`,
  authors: "authors",
  tags: "tags",
  breaking: "breaking",
  live: "live",
  liveBlog: (slug: string) => `live:${slug}`,
  markets: "markets",
  macro: "macro",
  wire: "wire",
  epaper: "epaper",
  pages: "pages",
  page: (slug: string) => `page:${slug}`,
} as const;

export function invalidateNewsroomCache(tags: string[], paths: string[] = []) {
  for (const tag of new Set(tags)) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch {
      // Ignore outside request context (e.g. CLI seed)
    }
  }
  for (const path of new Set(paths)) {
    try {
      revalidatePath(path);
    } catch {
      // Ignore outside request context
    }
  }
}
