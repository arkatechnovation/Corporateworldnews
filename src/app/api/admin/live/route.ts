import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, liveBlogs, liveBlogEntries, authors } from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";
import { slugify } from "@/lib/utils";
import type { LiveHighlight } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireStaff("reporter", "live");
  if (errorResponse) return errorResponse;

  const [blogs, entries, authorRows] = await Promise.all([
    db.select().from(liveBlogs).orderBy(desc(liveBlogs.startedAt)),
    db
      .select({
        entry: liveBlogEntries,
        authorName: authors.name,
      })
      .from(liveBlogEntries)
      .leftJoin(authors, eq(liveBlogEntries.authorId, authors.id))
      .orderBy(desc(liveBlogEntries.publishedAt))
      .limit(100),
    db.select().from(authors),
  ]);

  return NextResponse.json({
    blogs,
    entries: entries.map((e) => ({ ...e.entry, authorName: e.authorName || "Newsroom Desk" })),
    authors: authorRows,
  });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireStaff("reporter", "live");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();

    if (body.kind === "blog") {
      const title = String(body.title || "").trim();
      const summary = String(body.summary || "").trim();
      if (title.length < 4 || summary.length < 4) {
        return NextResponse.json({ error: "Title and summary are required." }, { status: 400 });
      }
      const baseSlug = slugify(body.slug || title) || `live-${Date.now()}`;
      const [created] = await db
        .insert(liveBlogs)
        .values({
          slug: baseSlug,
          title,
          summary,
          categoryId: body.categoryId ? Number(body.categoryId) : null,
          imageUrl: body.imageUrl || null,
          status: "live",
          pinnedHighlights: [],
          createdBy: session.id,
        })
        .returning();

      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "live_blog.create",
        entityType: "live_blog",
        entityId: created.id,
      });

      invalidateNewsroomCache([CACHE_TAGS.live, CACHE_TAGS.home], ["/", "/live", `/live/${created.slug}`]);
      return NextResponse.json({ blog: created }, { status: 201 });
    }

    // Otherwise create a live entry
    const liveBlogId = Number(body.liveBlogId);
    const title = String(body.title || "").trim();
    const bodyText = String(body.bodyText || "").trim();
    if (!Number.isFinite(liveBlogId) || title.length < 2 || bodyText.length < 2) {
      return NextResponse.json({ error: "Live blog ID, headline and update text are required." }, { status: 400 });
    }

    const now = new Date();
    const [entry] = await db
      .insert(liveBlogEntries)
      .values({
        liveBlogId,
        authorId: body.authorId ? Number(body.authorId) : null,
        title,
        bodyText,
        imageUrl: body.imageUrl || null,
        isPinned: Boolean(body.isPinned),
        publishedAt: now,
        updatedAt: now,
      })
      .returning();

    const [parent] = await db.select().from(liveBlogs).where(eq(liveBlogs.id, liveBlogId)).limit(1);
    if (parent) {
      let nextHighlights: LiveHighlight[] = Array.isArray(parent.pinnedHighlights) ? parent.pinnedHighlights : [];
      if (entry.isPinned) {
        const timeStr = now.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
          timeZone: "Asia/Kolkata",
        });
        nextHighlights = [{ id: `hl-${entry.id}`, text: entry.title, time: `${timeStr} IST` }, ...nextHighlights].slice(0, 6);
      }
      await db
        .update(liveBlogs)
        .set({ updatedAt: now, pinnedHighlights: nextHighlights })
        .where(eq(liveBlogs.id, liveBlogId));

      invalidateNewsroomCache(
        [CACHE_TAGS.live, CACHE_TAGS.liveBlog(parent.slug), CACHE_TAGS.home],
        ["/", "/live", `/live/${parent.slug}`]
      );
    }

    await recordAudit({
      staffUserId: session.id,
      staffName: session.name,
      action: "live_entry.publish",
      entityType: "live_blog_entry",
      entityId: entry.id,
      details: { liveBlogId, title: entry.title },
    });

    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to publish live update." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireStaff("editor", "live");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();

    if (body.kind === "entry") {
      const entryId = Number(body.entryId);
      const title = String(body.title || "").trim();
      const bodyText = String(body.bodyText || "").trim();
      if (!Number.isFinite(entryId) || title.length < 2 || bodyText.length < 2) {
        return NextResponse.json({ error: "Entry ID, headline and update text are required." }, { status: 400 });
      }
      const now = new Date();
      const [updated] = await db
        .update(liveBlogEntries)
        .set({
          title,
          bodyText,
          ...(body.authorId ? { authorId: Number(body.authorId) } : {}),
          ...(body.isPinned !== undefined ? { isPinned: Boolean(body.isPinned) } : {}),
          updatedAt: now,
        })
        .where(eq(liveBlogEntries.id, entryId))
        .returning();

      if (!updated) return NextResponse.json({ error: "Live entry not found." }, { status: 404 });

      const [parent] = await db.select().from(liveBlogs).where(eq(liveBlogs.id, updated.liveBlogId)).limit(1);
      if (parent) {
        invalidateNewsroomCache(
          [CACHE_TAGS.live, CACHE_TAGS.liveBlog(parent.slug), CACHE_TAGS.home],
          ["/", "/live", `/live/${parent.slug}`]
        );
      }

      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "live_entry.update",
        entityType: "live_blog_entry",
        entityId: updated.id,
        details: { title: updated.title },
      });
      return NextResponse.json({ entry: updated });
    }

    const blogId = Number(body.blogId);
    if (!Number.isFinite(blogId)) return NextResponse.json({ error: "blogId required." }, { status: 400 });

    const status = ["live", "paused", "ended"].includes(body.status) ? body.status : undefined;
    const title = typeof body.title === "string" && body.title.trim().length >= 4 ? body.title.trim() : undefined;
    const summary = typeof body.summary === "string" && body.summary.trim().length >= 4 ? body.summary.trim() : undefined;

    const [updated] = await db
      .update(liveBlogs)
      .set({
        ...(status ? { status } : {}),
        ...(status === "ended" ? { endedAt: new Date() } : {}),
        ...(title ? { title } : {}),
        ...(summary ? { summary } : {}),
        updatedAt: new Date(),
      })
      .where(eq(liveBlogs.id, blogId))
      .returning();

    if (updated) {
      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "live_blog.update",
        entityType: "live_blog",
        entityId: updated.id,
        details: { title: updated.title, status: updated.status },
      });
      invalidateNewsroomCache(
        [CACHE_TAGS.live, CACHE_TAGS.liveBlog(updated.slug), CACHE_TAGS.home],
        ["/", "/live", `/live/${updated.slug}`]
      );
    }

    return NextResponse.json({ blog: updated });
  } catch {
    return NextResponse.json({ error: "Update failed." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { session, errorResponse } = await requireStaff("editor", "live");
  if (errorResponse || !session) return errorResponse!;

  try {
    const { searchParams } = new URL(request.url);
    const kind = searchParams.get("kind");
    const id = Number(searchParams.get("id"));
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
    }

    if (kind === "blog") {
      const [deleted] = await db.delete(liveBlogs).where(eq(liveBlogs.id, id)).returning();
      if (!deleted) return NextResponse.json({ error: "Live blog not found." }, { status: 404 });
      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "live_blog.delete",
        entityType: "live_blog",
        entityId: id,
        details: { title: deleted.title },
      });
      invalidateNewsroomCache([CACHE_TAGS.live, CACHE_TAGS.home], ["/", "/live", `/live/${deleted.slug}`]);
      return NextResponse.json({ ok: true });
    }

    if (kind === "entry") {
      const [deleted] = await db.delete(liveBlogEntries).where(eq(liveBlogEntries.id, id)).returning();
      if (!deleted) return NextResponse.json({ error: "Live entry not found." }, { status: 404 });
      const [parent] = await db.select().from(liveBlogs).where(eq(liveBlogs.id, deleted.liveBlogId)).limit(1);
      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "live_entry.delete",
        entityType: "live_blog_entry",
        entityId: id,
        details: { title: deleted.title },
      });
      invalidateNewsroomCache(
        [CACHE_TAGS.live, CACHE_TAGS.home, ...(parent ? [CACHE_TAGS.liveBlog(parent.slug)] : [])],
        ["/", "/live", ...(parent ? [`/live/${parent.slug}`] : [])]
      );
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid kind." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Delete failed." }, { status: 500 });
  }
}
