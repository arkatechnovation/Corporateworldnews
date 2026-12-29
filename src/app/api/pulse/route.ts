import { isConnectionLimit } from "@/db";
import { getBreakingAlerts, getLiveBlogs, getMarketInstruments, getNewsWireItems } from "@/lib/queries";
import { ensureFreshOpenData } from "@/lib/open-data";

import { after } from "next/server";

export const dynamic = "force-dynamic";

async function loadPulse() {
  const [alerts, markets] = await Promise.all([getBreakingAlerts(), getMarketInstruments()]);
  const [blogs, wire] = await Promise.all([getLiveBlogs(), getNewsWireItems(40)]);
  const activeLive = blogs.find((b) => b.status === "live") ?? null;

  return {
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
  };
}

let pending: ReturnType<typeof loadPulse> | undefined;

export async function GET() {
  try {
    if (!pending) {
      after(ensureFreshOpenData);
      pending = loadPulse().finally(() => { pending = undefined; });
    }
    return Response.json(
      { ...(await pending), serverTime: new Date().toISOString() },
      {
        headers: {
          "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30",
        },
      }
    );
  } catch (error) {
    if (isConnectionLimit(error)) {
      return Response.json({ error: "Temporarily unavailable" }, {
        status: 503, headers: { "Retry-After": "30", "Cache-Control": "no-store" },
      });
    }
    return Response.json({ alerts: [], strip: [], activeLive: null, latestWire: [] }, { status: 500 });
  }
}
