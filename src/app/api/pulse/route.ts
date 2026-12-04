import { getBreakingAlerts, getLiveBlogs, getMarketInstruments, getNewsWireItems } from "@/lib/queries";
import { ensureFreshOpenData } from "@/lib/open-data";

import { after } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    after(ensureFreshOpenData);
    const [alerts, markets, blogs, wire] = await Promise.all([
      getBreakingAlerts(),
      getMarketInstruments(),
      getLiveBlogs(),
      getNewsWireItems(40),
    ]);

    const activeLive = blogs.find((b) => b.status === "live") ?? null;

    return Response.json(
      {
        alerts,
        strip: markets.strip,
        activeLive: activeLive
          ? {
              slug: activeLive.slug,
              title: activeLive.title,
              latestEntry: activeLive.entries[0] ?? null,
              entryCount: activeLive.entries.length,
            }
          : null,
        latestWire: wire,
        serverTime: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30",
        },
      }
    );
  } catch {
    return Response.json({ alerts: [], strip: [], activeLive: null, latestWire: [] }, { status: 500 });
  }
}
