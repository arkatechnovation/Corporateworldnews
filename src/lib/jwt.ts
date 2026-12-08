import { jwtVerify } from "jose";
import type { StaffRole } from "@/lib/types";

export const STAFF_COOKIE = "cwn_staff_session";
export const READER_COOKIE = "cwn_reader_session";

export function getJwtSecret() {
  if (process.env.NODE_ENV === "production" && (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32 || process.env.AUTH_SECRET === "cwnews-local-dev-secret-change-in-production-2026")) throw new Error("Set a strong production AUTH_SECRET.");
  const raw = process.env.AUTH_SECRET || "cwnews-local-dev-secret-change-in-production-2026";
  return new TextEncoder().encode(raw);
}

export type StaffSessionPayload = {
  sub: string;
  email: string;
  name: string;
  role: StaffRole;
  kind: "staff";
};

export type ReaderSessionPayload = {
  sub: string;
  email: string;
  name: string;
  tier: "free" | "premium";
  edition: "India" | "Global";
  kind: "reader";
};

export async function verifySessionToken<T extends StaffSessionPayload | ReaderSessionPayload>(
  token: string | undefined,
  expectedKind: T["kind"]
): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (payload.kind !== expectedKind || typeof payload.sub !== "string") return null;
    return payload as unknown as T;
  } catch {
    return null;
  }
}
