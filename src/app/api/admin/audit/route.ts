import { NextResponse } from "next/server";
import { desc, lt } from "drizzle-orm";
import { z } from "zod";
import { db, adminAuditLogs } from "@/db";
import { requireStaff } from "@/lib/admin-helpers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { errorResponse } = await requireStaff("reporter", "audit");
  if (errorResponse) return errorResponse;
  const raw = new URL(request.url).searchParams.get("before");
  const parsed = z.coerce.number().int().positive().safeParse(raw);
  if (raw !== null && !parsed.success) return NextResponse.json({ error: "Invalid activity cursor." }, { status: 400 });
  const rows = await db.select().from(adminAuditLogs)
    .where(raw !== null && parsed.success ? lt(adminAuditLogs.id, parsed.data) : undefined)
    .orderBy(desc(adminAuditLogs.id)).limit(51);
  return NextResponse.json({ logs: rows.slice(0, 50), hasMore: rows.length > 50 });
}
