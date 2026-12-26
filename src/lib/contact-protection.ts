import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { pool } from "@/db";

export function clientAddress(request: Request) {
  // The ingress proxy must append or overwrite the client address.
  const address = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return address && isIP(address) ? address : "unknown";
}

export async function retryAfter(key: string, limit: number, seconds: number) {
  const digest = createHash("sha256").update(key).digest("hex");
  // PostgreSQL serializes conflicting updates even across app instances.
  const { rows: [row] } = await pool.query(
    `INSERT INTO contact_rate_limits AS limits (key, attempts, expires_at)
     VALUES ($1, 1, now() + $2 * interval '1 second')
     ON CONFLICT (key) DO UPDATE SET
       attempts = CASE WHEN limits.expires_at <= now() THEN 1 ELSE limits.attempts + 1 END,
       expires_at = CASE WHEN limits.expires_at <= now() THEN excluded.expires_at ELSE limits.expires_at END
     RETURNING attempts, ceil(extract(epoch from expires_at - now()))::int AS remaining`,
    [digest, seconds],
  );
  if (Math.random() < 0.01) {
    await pool.query("DELETE FROM contact_rate_limits WHERE expires_at <= now()");
  }
  return row.attempts > limit ? Math.max(1, row.remaining) : 0;
}

export async function verifyCaptcha(token: string) {
  const secret = process.env.GOOGLE_SECRET_KEY || process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) throw new Error("Missing CAPTCHA secret");
  const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("CAPTCHA unavailable");
  const result = await response.json();
  const host = new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost").hostname.replace(/^www\./, "");
  return result.success === true && result.action === "contact_submit" &&
    typeof result.score === "number" && result.score >= 0.5 && result.score <= 1 && (
    result.hostname === host || result.hostname === `www.${host}` ||
    (process.env.NODE_ENV === "development" && result.hostname === "localhost")
  );
}
