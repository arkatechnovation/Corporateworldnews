import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, breakingAlerts } from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  label: z.string().trim().min(2).max(32).default("BREAKING NEWS"),
  headline: z.string().trim().min(5).max(300),
  targetUrl: z.string().trim().optional().nullable(),
  articleId: z.number().int().positive().optional().nullable(),
  priority: z.number().int().min(1).max(10).default(1),
  isActive: z.boolean().default(true),
  ttlMinutes: z.number().int().min(0).max(1440).optional(),
});

export async function GET() {
  const { errorResponse } = await requireStaff("reporter", "breaking");
  if (errorResponse) return errorResponse;

  const alerts = await db
    .select()
    .from(breakingAlerts)
    .orderBy(desc(breakingAlerts.isActive), desc(breakingAlerts.updatedAt));

  return NextResponse.json({ alerts });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireStaff("editor", "breaking");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Headline must be at least 5 characters." }, { status: 400 });
    }
    const d = parsed.data;
    const now = new Date();
    const expiresAt = d.ttlMinutes && d.ttlMinutes > 0 ? new Date(now.getTime() + d.ttlMinutes * 60000) : null;

    const [alert] = await db
      .insert(breakingAlerts)
      .values({
        label: d.label.toUpperCase(),
        headline: d.headline,
        targetUrl: d.targetUrl || "/latest",
        articleId: d.articleId ?? null,
        priority: d.priority,
        isActive: d.isActive,
        startsAt: now,
        expiresAt,
        createdBy: session.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    await recordAudit({
      staffUserId: session.id,
      staffName: session.name,
      action: "breaking.create",
      entityType: "breaking_alert",
      entityId: alert.id,
      details: { headline: alert.headline },
    });

    invalidateNewsroomCache([CACHE_TAGS.breaking, CACHE_TAGS.home], ["/"]);
    return NextResponse.json({ alert }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to create breaking alert." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireStaff("editor", "breaking");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();
    const id = Number(body.id);
    if (!Number.isFinite(id)) return NextResponse.json({ error: "ID required." }, { status: 400 });

    const updates: Partial<typeof breakingAlerts.$inferInsert> = { updatedAt: new Date() };
    if (typeof body.isActive === "boolean") updates.isActive = body.isActive;
    if (typeof body.headline === "string" && body.headline.trim()) updates.headline = body.headline.trim();
    if (typeof body.label === "string" && body.label.trim()) updates.label = body.label.trim().toUpperCase();
    if (body.targetUrl !== undefined) updates.targetUrl = body.targetUrl;

    const [updated] = await db
      .update(breakingAlerts)
      .set(updates)
      .where(eq(breakingAlerts.id, id))
      .returning();

    invalidateNewsroomCache([CACHE_TAGS.breaking, CACHE_TAGS.home], ["/"]);
    return NextResponse.json({ alert: updated });
  } catch {
    return NextResponse.json({ error: "Update failed." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { session, errorResponse } = await requireStaff("editor", "breaking");
  if (errorResponse || !session) return errorResponse!;

  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get("id"));
  if (!Number.isFinite(id)) return NextResponse.json({ error: "ID required." }, { status: 400 });

  await db.delete(breakingAlerts).where(eq(breakingAlerts.id, id));
  invalidateNewsroomCache([CACHE_TAGS.breaking, CACHE_TAGS.home], ["/"]);
  return NextResponse.json({ ok: true });
}
