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
  const articles = await getPublishedArticles(40);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Corporate News — Business. Beyond the Headlines.</title>
    <link>${esc(baseUrl)}</link>
    <description>Independent journalism and informed perspectives on Indian and global business.</description>
    <language>en-in</language>
${articles
  .map(
    (a) => `    <item>
      <title>${esc(a.title)}</title>
      <link>${esc(`${baseUrl}/article/${a.slug}`)}</link>
      <guid>${esc(`${baseUrl}/article/${a.slug}`)}</guid>
      <pubDate>${new Date(a.publishedAtIso).toUTCString()}</pubDate>
      <category>${esc(a.categoryName)}</category>
      <description>${esc(a.summary)}</description>
    </item>`
  )
  .join("\n")}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
