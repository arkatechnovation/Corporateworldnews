import { getPublishedArticles } from "@/lib/queries";

export const dynamic = "force-dynamic";

function esc(val: string) {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const articles = await getPublishedArticles(100);
  const cutoff = Date.now() - 48 * 60 * 60 * 1000;
  const recent = articles.filter((a) => new Date(a.publishedAtIso).getTime() >= cutoff);
  const list = recent.length ? recent : articles.slice(0, 20);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${list
  .map(
    (a) => `  <url>
    <loc>${esc(`${baseUrl}/article/${a.slug}`)}</loc>
    <news:news>
      <news:publication>
        <news:name>Corporate News</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${esc(a.publishedAtIso)}</news:publication_date>
      <news:title>${esc(a.title)}</news:title>
    </news:news>
  </url>`
  )
  .join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
