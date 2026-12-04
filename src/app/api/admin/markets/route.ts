import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, marketInstruments } from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { canManageMarkets } from "@/lib/auth";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";
import type { SparklinePoint } from "@/lib/types";

export const dynamic = "force-dynamic";

const bulkSaveSchema = z.object({
  rows: z.array(
    z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1),
      price: z.string().trim().min(1),
      changePct: z.string().trim().min(1),
      changeAbs: z.string().trim().optional().nullable(),
      isUp: z.boolean(),
      manualOverride: z.boolean(),
      displayOrder: z.number().int().min(0),
    })
  ),
});

const createRowSchema = z.object({
  symbol: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(120),
  group: z.enum(["index", "gainer", "loser", "active", "commodity", "currency"]),
  price: z.string().trim().min(1).max(40),
  changePct: z.string().trim().min(1).max(24),
  isUp: z.boolean().default(true),
});

export async function GET() {
  const { errorResponse } = await requireStaff("reporter", "markets");
  if (errorResponse) return errorResponse;

  const rows = await db
    .select()
    .from(marketInstruments)
    .orderBy(asc(marketInstruments.group), asc(marketInstruments.displayOrder), asc(marketInstruments.id));

  return NextResponse.json({ instruments: rows });
}

export async function PUT(request: Request) {
  const { session, errorResponse } = await requireStaff("market_ops", "markets");
  if (errorResponse || !session) return errorResponse!;
  if (!canManageMarkets(session.role)) {
    return NextResponse.json({ error: "Insufficient market desk permissions." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = bulkSaveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid market data payload." }, { status: 400 });
    }

    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    for (const row of parsed.data.rows) {
      const numeric = parseFloat(row.price.replace(/[^0-9.-]/g, "")) || 0;
      const [existing] = await db
        .select({ sparklinePoints: marketInstruments.sparklinePoints })
        .from(marketInstruments)
        .where(eq(marketInstruments.id, row.id))
        .limit(1);

      let points: SparklinePoint[] = Array.isArray(existing?.sparklinePoints)
        ? existing.sparklinePoints
        : [];
      if (numeric > 0) {
        if (points.length && points[points.length - 1].time === todayStr) {
          points = [...points.slice(0, -1), { time: todayStr, value: numeric }];
        } else {
          points = [...points.slice(-14), { time: todayStr, value: numeric }];
        }
      }

      await db
        .update(marketInstruments)
        .set({
          name: row.name,
          price: row.price,
          numericPrice: numeric,
          changePct: row.changePct,
          changeAbs: row.changeAbs ?? null,
          isUp: row.isUp,
          manualOverride: row.manualOverride,
          displayOrder: row.displayOrder,
          sparklinePoints: points,
          source: "manual",
          updatedAt: now,
        })
        .where(eq(marketInstruments.id, row.id));
    }

    await recordAudit({
      staffUserId: session.id,
      staffName: session.name,
      action: "markets.bulk_update",
      entityType: "market_instruments",
      details: { count: parsed.data.rows.length },
    });

    invalidateNewsroomCache([CACHE_TAGS.markets, CACHE_TAGS.home], ["/", "/markets"]);
    return NextResponse.json({ ok: true, updatedAt: now.toISOString() });
  } catch {
    return NextResponse.json({ error: "Failed to save market instruments." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireStaff("market_ops", "markets");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();
    const parsed = createRowSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid market row." }, { status: 400 });
    }

    const d = parsed.data;
    const numeric = parseFloat(d.price.replace(/[^0-9.-]/g, "")) || 100;
    const todayStr = new Date().toISOString().slice(0, 10);

    const [created] = await db
      .insert(marketInstruments)
      .values({
        symbol: d.symbol.toUpperCase(),
        name: d.name,
        group: d.group,
        price: d.price,
        numericPrice: numeric,
        changePct: d.changePct,
        isUp: d.isUp,
        sparklinePoints: [{ time: todayStr, value: numeric }],
        displayOrder: 99,
        manualOverride: true,
        source: "manual",
      })
      .returning();

    invalidateNewsroomCache([CACHE_TAGS.markets, CACHE_TAGS.home], ["/", "/markets"]);
    return NextResponse.json({ instrument: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not add instrument." },
      { status: 500 }
    );
  }
}
