import type { MetadataRoute } from "next";
import { getCategories, getPublishedArticles, getLiveBlogs } from "@/lib/queries";

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const [categories, articles, blogs] = await Promise.all([
    getCategories(),
    getPublishedArticles(200),
    getLiveBlogs(),
  ]);

  const staticRoutes = ["", "/latest", "/trending", "/premium", "/markets", "/live", "/epaper", "/about", "/contact"];

  return [
    ...staticRoutes.map((route) => ({
      url: `${baseUrl}${route}`,
      lastModified: new Date(),
      changeFrequency: "hourly" as const,
      priority: route === "" ? 1 : 0.8,
    })),
    ...categories.map((c) => ({
      url: `${baseUrl}/${c.slug}`,
      lastModified: new Date(),
      changeFrequency: "hourly" as const,
      priority: 0.8,
    })),
    ...articles.map((a) => ({
      url: `${baseUrl}/article/${a.slug}`,
      lastModified: new Date(a.updatedAtIso),
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    ...blogs.map((b) => ({
      url: `${baseUrl}/live/${b.slug}`,
      lastModified: new Date(b.updatedAtIso),
      changeFrequency: "always" as const,
      priority: 0.9,
    })),
  ];
}
