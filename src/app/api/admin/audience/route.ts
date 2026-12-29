import { resolvePage } from "@/lib/pages";
import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, newsletterSubscribers, contactMessages, staticPages } from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { notifyContactInbox } from "@/lib/contact-mail";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { errorResponse } = await requireStaff("reporter", "audience");
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  if (searchParams.get("export") === "subscribers") {
    const rows = await db
      .select()
      .from(newsletterSubscribers)
      .orderBy(desc(newsletterSubscribers.createdAt));

    const csv = ["id,email,source,created_at"]
      .concat(
        rows.map((r) => `${r.id},"${r.email.replace(/"/g, '""')}",${r.source},${r.createdAt.toISOString()}`)
      )
      .join("\n");

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="subscribers.csv"',
      },
    });
  }

  const [subscribers, messages, pages] = await Promise.all([
    db.select().from(newsletterSubscribers).orderBy(desc(newsletterSubscribers.createdAt)).limit(200),
    db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(200),
    db.select().from(staticPages),
  ]);

  return NextResponse.json({ subscribers, messages, pages: pages.map(resolvePage) });
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireStaff("editor", "audience");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();

    if (body.kind === "resend") {
      if (!Number.isSafeInteger(body.id) || body.id < 1) {
        return NextResponse.json({ error: "Invalid inquiry." }, { status: 400 });
      }
      const [inquiry] = await db.select().from(contactMessages).where(eq(contactMessages.id, body.id)).limit(1);
      if (!inquiry) return NextResponse.json({ error: "Inquiry not found." }, { status: 404 });
      try {
        await notifyContactInbox(inquiry);
      } catch {
        return NextResponse.json({ error: "SMTP delivery failed. The inquiry is still saved." }, { status: 502 });
      }
      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "resend_notification",
        entityType: "contact_message",
        entityId: inquiry.id,
      });
      return NextResponse.json({ ok: true });
    }

    if (body.kind === "message") {
      const id = Number(body.id);
      const status = ["new", "reviewed", "archived"].includes(body.status) ? body.status : "reviewed";
      await db.update(contactMessages).set({ status }).where(eq(contactMessages.id, id));
      return NextResponse.json({ ok: true });
    }

    if (body.kind === "page") {
      const slug = String(body.slug || "").trim();
      if (!slug) return NextResponse.json({ error: "Page slug required." }, { status: 400 });
      await db
        .update(staticPages)
        .set({
          eyebrow: String(body.eyebrow || ""),
          title: String(body.title || ""),
          introduction: String(body.introduction || ""),
          sections: Array.isArray(body.sections) ? body.sections : [],
          updatedBy: session.id,
          updatedAt: new Date(),
        })
        .where(eq(staticPages.slug, slug));

      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "static_page.update",
        entityType: "static_page",
        entityId: slug,
      });

      invalidateNewsroomCache([CACHE_TAGS.pages, CACHE_TAGS.page(slug)], [`/${slug}`]);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Update failed." }, { status: 500 });
  }
}
