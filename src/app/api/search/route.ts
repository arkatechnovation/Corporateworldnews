import { searchPublishedArticles } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") || "";
  const category = searchParams.get("category") || undefined;
  const format = searchParams.get("format") || undefined;
  const premiumOnly = searchParams.get("premium") === "true";
  const limit = Number(searchParams.get("limit") || "24");

  try {
    const results = await searchPublishedArticles({
      q,
      category,
      format,
      premiumOnly,
      limit: Number.isFinite(limit) ? Math.max(1, Math.trunc(limit)) : 24,
    });
    return Response.json({ results, total: results.length }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ results: [], total: 0 }, { status: 500 });
  }
}
