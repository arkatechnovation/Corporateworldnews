import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, staffUsers } from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { hashPassword } from "@/lib/auth";
import { ADMIN_MODULES } from "@/lib/admin-access";

export const dynamic = "force-dynamic";

const fields = {
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  role: z.enum(["reporter", "market_ops", "editor", "managing_editor", "super_admin"]),
  isActive: z.boolean(),
  menuAccess: z.array(z.enum(ADMIN_MODULES.map(item => item.id))).max(ADMIN_MODULES.length).nullable().optional(),
};
const password = z.string().min(12, "Use a password with at least 12 characters.").max(128);
const createSchema = z.object({ ...fields, password });
const updateSchema = z.object({ ...fields, password: password.optional(), id: z.number().int().positive() });
const publicFields = {
  id: staffUsers.id, name: staffUsers.name, email: staffUsers.email,
  role: staffUsers.role, isActive: staffUsers.isActive, lastLoginAt: staffUsers.lastLoginAt,
  menuAccess: staffUsers.menuAccess,
};

export async function GET() {
  const { session, errorResponse } = await requireStaff("super_admin", "team");
  if (errorResponse || !session) return errorResponse!;
  const users = await db.select(publicFields).from(staffUsers).orderBy(asc(staffUsers.name)).limit(500);
  return NextResponse.json({ users, currentUserId: session.id });
}

async function save(request: Request, updating: boolean) {
  const { session, errorResponse } = await requireStaff("super_admin", "team");
  if (errorResponse || !session) return errorResponse!;
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = (updating ? updateSchema : createSchema).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const data = parsed.data;
  const id = "id" in data ? data.id : undefined;
  if (id === session.id && (!data.isActive || data.role !== "super_admin")) {
    return NextResponse.json({ error: "You cannot disable your own account or remove your administrator role." }, { status: 400 });
  }
  try {
    const passwordHash = data.password ? hashPassword(data.password) : undefined;
    const values = {
      name: data.name, email: data.email, role: data.role, isActive: data.isActive,
      ...(data.menuAccess !== undefined ? { menuAccess: data.menuAccess === null ? null : [...new Set(data.menuAccess)] } : {}),
      ...(passwordHash ? { passwordHash } : {}),
    };
    const [user] = id
      ? await db.update(staffUsers).set(values).where(eq(staffUsers.id, id)).returning(publicFields)
      : await db.insert(staffUsers).values({ ...values, passwordHash: passwordHash! }).returning(publicFields);
    if (!user) return NextResponse.json({ error: "Staff account not found." }, { status: 404 });
    await recordAudit({ staffUserId: session.id, staffName: session.name, action: id ? "staff.update" : "staff.create", entityType: "staff_user", entityId: user.id, details: { role: user.role, isActive: user.isActive, menuAccess: user.menuAccess } });
    return NextResponse.json({ user }, { status: id ? 200 : 201 });
  } catch (err) {
    const cause = err && typeof err === "object" && "cause" in err ? err.cause : err;
    if (cause && typeof cause === "object" && "code" in cause && cause.code === "23505") {
      return NextResponse.json({ error: "A staff account already uses this email address." }, { status: 409 });
    }
    return NextResponse.json({ error: "Could not save the staff account." }, { status: 500 });
  }
}

export async function POST(request: Request) { return save(request, false); }
export async function PATCH(request: Request) { return save(request, true); }
