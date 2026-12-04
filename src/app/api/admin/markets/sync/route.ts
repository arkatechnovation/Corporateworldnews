import { NextResponse } from "next/server";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { syncLiveMarketInstruments, syncMacroEconomyIndicators } from "@/lib/open-data";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { session, errorResponse } = await requireStaff("market_ops", "markets");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json().catch(() => ({}));
    const force = Boolean(body?.force);
    const [markets, macro] = await Promise.all([
      syncLiveMarketInstruments({ force }),
      syncMacroEconomyIndicators(),
    ]);

    await recordAudit({
      staffUserId: session.id,
      staffName: session.name,
      action: "markets.live_sync",
      entityType: "market_instruments",
      details: { markets, macro },
    });

    return NextResponse.json({ ok: true, markets, macro });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Live market sync failed." },
      { status: 500 }
    );
  }
}
