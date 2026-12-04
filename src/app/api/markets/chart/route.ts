import { NextResponse } from "next/server";
import { getChartSeriesForSymbol } from "@/lib/open-data";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = (searchParams.get("symbol") || "NIFTY50").trim();
  const rawRange = (searchParams.get("range") || "1M").toUpperCase();
  const range = (["1W", "1M", "6M", "1Y"].includes(rawRange) ? rawRange : "1M") as
    | "1W"
    | "1M"
    | "6M"
    | "1Y";

  try {
    const points = await getChartSeriesForSymbol(symbol, range);
    return NextResponse.json(
      { symbol, range, points },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  } catch {
    return NextResponse.json({ symbol, range, points: [] }, { status: 500 });
  }
}
