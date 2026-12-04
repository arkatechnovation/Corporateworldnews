import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { SignJWT } from "jose";
import { eq } from "drizzle-orm";
import { db, staffUsers, readers } from "@/db";
import {
  STAFF_COOKIE,
  READER_COOKIE,
  verifySessionToken,
  type StaffSessionPayload,
  type ReaderSessionPayload,
} from "@/lib/jwt";
import type { StaffRole } from "@/lib/types";

export { STAFF_COOKIE, READER_COOKIE, verifySessionToken };
export type { StaffSessionPayload, ReaderSessionPayload };

function getJwtSecret() {
  const raw = process.env.AUTH_SECRET || "cwnews-local-dev-secret-change-in-production-2026";
  return new TextEncoder().encode(raw);
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(keyHex, "hex");
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

export async function signStaffToken(payload: Omit<StaffSessionPayload, "kind">) {
  return new SignJWT({ ...payload, kind: "staff" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function signReaderToken(payload: Omit<ReaderSessionPayload, "kind">) {
  return new SignJWT({ ...payload, kind: "reader" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getJwtSecret());
}

export async function getStaffSession() {
  const store = await cookies();
  const token = store.get(STAFF_COOKIE)?.value;
  const decoded = await verifySessionToken<StaffSessionPayload>(token, "staff");
  if (!decoded) return null;
  const id = Number(decoded.sub);
  if (!Number.isFinite(id)) return null;
  const [user] = await db
    .select({
      id: staffUsers.id,
      name: staffUsers.name,
      email: staffUsers.email,
      role: staffUsers.role,
      menuAccess: staffUsers.menuAccess,
      avatarUrl: staffUsers.avatarUrl,
      isActive: staffUsers.isActive,
    })
    .from(staffUsers)
    .where(eq(staffUsers.id, id))
    .limit(1);
  if (!user || !user.isActive) return null;
  return { ...user, role: user.role as StaffRole };
}

export async function getReaderSession() {
  const store = await cookies();
  const token = store.get(READER_COOKIE)?.value;
  const decoded = await verifySessionToken<ReaderSessionPayload>(token, "reader");
  if (!decoded) return null;
  const id = Number(decoded.sub);
  if (!Number.isFinite(id)) return null;
  const [reader] = await db
    .select({
      id: readers.id,
      name: readers.name,
      email: readers.email,
      tier: readers.tier,
      edition: readers.edition,
    })
    .from(readers)
    .where(eq(readers.id, id))
    .limit(1);
  if (!reader) return null;
  return {
    ...reader,
    tier: (reader.tier === "premium" ? "premium" : "free") as "free" | "premium",
    edition: (reader.edition === "Global" ? "Global" : "India") as "India" | "Global",
  };
}

const ROLE_WEIGHT: Record<StaffRole, number> = {
  reporter: 1,
  market_ops: 2,
  editor: 3,
  managing_editor: 4,
  super_admin: 5,
};

export function hasMinRole(role: StaffRole, required: StaffRole): boolean {
  return (ROLE_WEIGHT[role] ?? 0) >= (ROLE_WEIGHT[required] ?? 99);
}

export function canPublishContent(role: StaffRole): boolean {
  return role === "super_admin" || role === "managing_editor" || role === "editor";
}

export function canManageMarkets(role: StaffRole): boolean {
  return role === "super_admin" || role === "managing_editor" || role === "market_ops";
}
