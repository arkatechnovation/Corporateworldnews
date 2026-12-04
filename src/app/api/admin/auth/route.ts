import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, staffUsers } from "@/db";
import {
  getStaffSession,
  signStaffToken,
  STAFF_COOKIE,
  verifyPassword,
} from "@/lib/auth";
import { firstAdminPath } from "@/lib/admin-access";
import { recordAudit } from "@/lib/admin-helpers";
import type { StaffRole } from "@/lib/types";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(4),
});

export async function GET() {
  const session = await getStaffSession();
  return NextResponse.json({ user: session });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email and password are required." }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const [user] = await db
      .select()
      .from(staffUsers)
      .where(eq(staffUsers.email, email))
      .limit(1);

    if (!user || !user.isActive || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json({ error: "Invalid newsroom credentials." }, { status: 401 });
    }

    await db
      .update(staffUsers)
      .set({ lastLoginAt: new Date() })
      .where(eq(staffUsers.id, user.id));

    const token = await signStaffToken({
      sub: String(user.id),
      email: user.email,
      name: user.name,
      role: user.role as StaffRole,
    });

    await recordAudit({
      staffUserId: user.id,
      staffName: user.name,
      action: "staff.login",
      entityType: "staff_user",
      entityId: user.id,
    });

    const res = NextResponse.json({
      redirectTo: firstAdminPath({ role: user.role as StaffRole, menuAccess: user.menuAccess }) ?? "/admin",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl,
      },
    });

    res.cookies.set(STAFF_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch {
    return NextResponse.json({ error: "Unable to sign in." }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(STAFF_COOKIE);
  return res;
}
