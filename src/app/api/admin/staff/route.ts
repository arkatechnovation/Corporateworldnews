import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, staffUsers } from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { hashPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

const ROLES = ["reporter", "market_ops", "editor", "managing_editor", "super_admin"] as const;

const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  role: z.enum(ROLES).default("reporter"),
});

const updateStaffSchema = z.object({
  id: z.number().int().positive(),
  role: z.enum(ROLES).optional(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export async function GET() {
  const { errorResponse } = await requireStaff("managing_editor", "team");
  if (errorResponse) return errorResponse;

  const users = await db
    .select({
      id: staffUsers.id,
      name: staffUsers.name,
      email: staffUsers.email,
      role: staffUsers.role,
      isActive: staffUsers.isActive,
      lastLoginAt: staffUsers.lastLoginAt,
      createdAt: staffUsers.createdAt,
    })
    .from(staffUsers)
    .orderBy(desc(staffUsers.createdAt));

  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireStaff("managing_editor", "team");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();
    const parsed = createStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid staff payload." }, { status: 400 });
    }

    const { name, email, password, role } = parsed.data;
    if (role === "super_admin" && session.role !== "super_admin") {
      return NextResponse.json({ error: "Only Super Admins can assign the super_admin role." }, { status: 403 });
    }

    const normalizedEmail = email.toLowerCase();
    const [existing] = await db
      .select({ id: staffUsers.id })
      .from(staffUsers)
      .where(eq(staffUsers.email, normalizedEmail))
      .limit(1);
    if (existing) {
      return NextResponse.json({ error: "A staff user with this email already exists." }, { status: 409 });
    }

    const [created] = await db
      .insert(staffUsers)
      .values({
        name,
        email: normalizedEmail,
        passwordHash: hashPassword(password),
        role,
        isActive: true,
      })
      .returning({
        id: staffUsers.id,
        name: staffUsers.name,
        email: staffUsers.email,
        role: staffUsers.role,
        isActive: staffUsers.isActive,
        createdAt: staffUsers.createdAt,
      });

    await recordAudit({
      staffUserId: session.id,
      staffName: session.name,
      action: "staff.created",
      entityType: "staff_user",
      entityId: created.id,
      details: { email: created.email, role: created.role },
    });
    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    console.error("Create staff error:", error);
    return NextResponse.json({ error: "Could not create staff user." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireStaff("managing_editor", "team");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();
    const parsed = updateStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid update payload." }, { status: 400 });
    }

    const { id, role, isActive, newPassword } = parsed.data;
    if (id === session.id && isActive === false) {
      return NextResponse.json({ error: "You cannot deactivate your own active session." }, { status: 400 });
    }
    if (role === "super_admin" && session.role !== "super_admin") {
      return NextResponse.json({ error: "Only Super Admins can promote to super_admin." }, { status: 403 });
    }

    const updates: Record<string, unknown> = {};
    if (role !== undefined) updates.role = role;
    if (isActive !== undefined) updates.isActive = isActive;
    if (newPassword) updates.passwordHash = hashPassword(newPassword);

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No changes provided." }, { status: 400 });
    }

    const [updated] = await db
      .update(staffUsers)
      .set(updates)
      .where(eq(staffUsers.id, id))
      .returning({
        id: staffUsers.id,
        name: staffUsers.name,
        email: staffUsers.email,
        role: staffUsers.role,
        isActive: staffUsers.isActive,
      });

    if (!updated) {
      return NextResponse.json({ error: "Staff user not found." }, { status: 404 });
    }

    await recordAudit({
      staffUserId: session.id,
      staffName: session.name,
      action: "staff.updated",
      entityType: "staff_user",
      entityId: updated.id,
      details: {
        role: updated.role,
        isActive: updated.isActive,
        passwordReset: Boolean(newPassword),
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("Update staff error:", error);
    return NextResponse.json({ error: "Could not update staff user." }, { status: 500 });
  }
}
