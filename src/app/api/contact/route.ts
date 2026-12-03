import { db } from "@/db";
import { contactMessages } from "@/db/schema";

export async function POST(request: Request) {
  try { const body = await request.json(); const name = typeof body.name === "string" ? body.name.trim() : ""; const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""; const message = typeof body.message === "string" ? body.message.trim() : ""; const subject = typeof body.subject === "string" ? body.subject.trim() : "General enquiry"; if (name.length < 2 || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || message.length < 10 || message.length > 5000 || subject.length > 120) return Response.json({ error: "Please complete all fields with valid details." }, { status: 400 }); await db.insert(contactMessages).values({ name, email, subject, message }); return Response.json({ message: "Thank you for reaching out. Your message has been saved for our editorial team." }); } catch { return Response.json({ error: "We couldn’t send your message. Please try again." }, { status: 500 }); }
}
