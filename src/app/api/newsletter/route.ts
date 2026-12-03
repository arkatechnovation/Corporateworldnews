import { db } from "@/db";
import { newsletterSubscribers } from "@/db/schema";

export async function POST(request: Request) {
  try { const body = await request.json(); const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""; if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return Response.json({ error: "Please enter a valid email address." }, { status: 400 }); const source = body.source === "premium" ? "premium" : "newsletter"; await db.insert(newsletterSubscribers).values({ email, source }).onConflictDoNothing({ target: newsletterSubscribers.email }); return Response.json({ message: "Your subscription is confirmed. Welcome to a clearer perspective on business." }); } catch { return Response.json({ error: "We couldn’t save your subscription. Please try again." }, { status: 500 }); }
}
