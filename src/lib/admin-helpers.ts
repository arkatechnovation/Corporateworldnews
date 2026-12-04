import { NextResponse } from "next/server";
import { db, adminAuditLogs } from "@/db";
import { getStaffSession, hasMinRole } from "@/lib/auth";
import type { StaffRole } from "@/lib/types";

export async function requireStaff(minRole: StaffRole = "reporter") {
  const session = await getStaffSession();
  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  if (!hasMinRole(session.role, minRole)) {
    return {
      session: null,
      errorResponse: NextResponse.json({ error: "Insufficient permissions." }, { status: 403 }),
    };
  }
  return { session, errorResponse: null };
}

export async function recordAudit(params: {
  staffUserId: number;
  staffName: string;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  details?: Record<string, unknown>;
}) {
  try {
    await db.insert(adminAuditLogs).values({
      staffUserId: params.staffUserId,
      staffName: params.staffName,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId != null ? String(params.entityId) : null,
      details: params.details ?? {},
    });
  } catch {
    // non-fatal
  }
}
