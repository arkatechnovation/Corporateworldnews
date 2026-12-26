import { after } from "next/server";
import { z } from "zod";
import { db, contactMessages } from "@/db";
import { notifyContactInbox } from "@/lib/contact-mail";
import { clientAddress, retryAfter, verifyCaptcha } from "@/lib/contact-protection";

const inquirySchema = z.object({
  name: z.string().trim().min(2).max(120).regex(/^[^\r\n]+$/),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  subject: z.string().trim().min(1).max(120).regex(/^[^\r\n]+$/).default("General enquiry"),
  message: z.string().trim().min(10).max(5000),
});

function limited(seconds: number) {
  return Response.json({ error: `Too many submissions. Try again in ${seconds} seconds.` }, {
    status: 429, headers: { "Retry-After": String(seconds) },
  });
}

export async function POST(request: Request) {
  try {
    const globalWait = await retryAfter("contact:all", 120, 60);
    if (globalWait) return limited(globalWait);
    const ipWait = await retryAfter(`ip:${clientAddress(request)}`, 10, 60);
    if (ipWait) return limited(ipWait);
    const body = await request.json().catch(() => null);
    const input = inquirySchema.safeParse(body);
    if (!input.success) {
      return Response.json({ error: "Please complete all fields with valid details." }, { status: 400 });
    }
    const token = body["g-recaptcha-response"];
    try {
      if (typeof token !== "string" || !token.trim() || token.length > 8192 || !(await verifyCaptcha(token))) {
        return Response.json({ error: "Verification failed. Please try again." }, { status: 400 });
      }
    } catch {
      return Response.json({ error: "Verification is unavailable. Please try again later." }, { status: 503 });
    }
    const emailWait = await retryAfter(`email:${input.data.email}`, 3, 600);
    if (emailWait) return limited(emailWait);
    const [saved] = await db.insert(contactMessages).values(input.data).returning();
    after(async () => {
      try {
        await notifyContactInbox(saved);
      } catch {
        console.error("Contact notification failed for inquiry", saved.id);
      }
    });
    return Response.json({ message: "Thank you for reaching out. Your message has been saved for our editorial team." });
  } catch {
    return Response.json({ error: "We couldn’t save your message. Please try again." }, { status: 500 });
  }
}
