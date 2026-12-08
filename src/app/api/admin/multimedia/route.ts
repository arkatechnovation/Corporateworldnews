import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, videoStories, podcastEpisodes } from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { CACHE_TAGS, invalidateNewsroomCache } from "@/lib/cache";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

const createVideoSchema = z.object({
  kind: z.literal("video"),
  title: z.string().trim().min(3).max(240),
  summary: z.string().trim().min(5).max(500),
  category: z.string().trim().min(2).max(60).default("Markets"),
  videoUrl: z.string().trim().optional().nullable(),
  posterUrl: z.string().trim().min(5),
  durationLabel: z.string().trim().max(24).default("0:55"),
  articleSlug: z.string().trim().optional().nullable(),
  slides: z
    .array(
      z.object({
        headline: z.string().trim().min(2),
        caption: z.string().trim().min(2),
        imageUrl: z.string().trim().optional(),
      })
    )
    .optional()
    .default([]),
});

const createPodcastSchema = z.object({
  kind: z.literal("podcast"),
  title: z.string().trim().min(3).max(240),
  showName: z.string().trim().min(2).max(120).default("Morning Market Brief"),
  hostName: z.string().trim().min(2).max(120).default("Corporate News Desk"),
  summary: z.string().trim().min(5).max(600),
  audioUrl: z.string().trim().min(5),
  coverUrl: z.string().trim().min(5),
  durationLabel: z.string().trim().max(24).default("07:00"),
  episodeNumber: z.number().int().positive().default(1),
});

export async function GET() {
  const { errorResponse } = await requireStaff("reporter", "media");
  if (errorResponse) return errorResponse;

  try {
    const [stories, episodes] = await Promise.all([
      db.select().from(videoStories).orderBy(desc(videoStories.publishedAt)).limit(50),
      db.select().from(podcastEpisodes).orderBy(desc(podcastEpisodes.publishedAt)).limit(50),
    ]);
    return NextResponse.json({ stories, episodes });
  } catch {
    return NextResponse.json({ stories: [], episodes: [], needsPush: true });
  }
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireStaff("reporter", "media");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();

    if (body.kind === "video") {
      const parsed = createVideoSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid video story." }, { status: 400 });
      }
      const d = parsed.data;
      const slug = `${slugify(d.title)}-${Date.now().toString(36)}`;
      const [created] = await db
        .insert(videoStories)
        .values({
          slug,
          title: d.title,
          summary: d.summary,
          category: d.category,
          videoUrl: d.videoUrl || null,
          posterUrl: d.posterUrl,
          durationLabel: d.durationLabel,
          slides: d.slides,
          articleSlug: d.articleSlug || null,
          isPublished: true,
        })
        .returning();

      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "video_story.created",
        entityType: "video_story",
        entityId: created.id,
        details: { title: created.title },
      });
      invalidateNewsroomCache([CACHE_TAGS.home], ["/", "/stories"]);
      return NextResponse.json({ story: created }, { status: 201 });
    }

    if (body.kind === "podcast") {
      const parsed = createPodcastSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid podcast episode." }, { status: 400 });
      }
      const d = parsed.data;
      const slug = `${slugify(d.title)}-${Date.now().toString(36)}`;
      const [created] = await db
        .insert(podcastEpisodes)
        .values({
          slug,
          title: d.title,
          showName: d.showName,
          hostName: d.hostName,
          summary: d.summary,
          audioUrl: d.audioUrl,
          coverUrl: d.coverUrl,
          durationLabel: d.durationLabel,
          episodeNumber: d.episodeNumber,
          isPublished: true,
        })
        .returning();

      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "podcast.created",
        entityType: "podcast_episode",
        entityId: created.id,
        details: { title: created.title },
      });
      invalidateNewsroomCache([CACHE_TAGS.home], ["/", "/podcasts"]);
      return NextResponse.json({ episode: created }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported multimedia kind." }, { status: 400 });
  } catch (error) {
    console.error("Multimedia create error:", error);
    return NextResponse.json({ error: "Could not save multimedia item (ensure npm run db:push has been run)." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireStaff("editor", "media");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();
    const id = Number(body.id);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
    }

    if (body.kind === "video") {
      const parsed = createVideoSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid video story." }, { status: 400 });
      }
      const d = parsed.data;
      const [updated] = await db
        .update(videoStories)
        .set({
          title: d.title,
          summary: d.summary,
          category: d.category,
          videoUrl: d.videoUrl || null,
          posterUrl: d.posterUrl,
          durationLabel: d.durationLabel,
          slides: d.slides,
          articleSlug: d.articleSlug || null,
        })
        .where(eq(videoStories.id, id))
        .returning();
      if (!updated) return NextResponse.json({ error: "Video story not found." }, { status: 404 });

      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "video_story.updated",
        entityType: "video_story",
        entityId: updated.id,
        details: { title: updated.title },
      });
      invalidateNewsroomCache([CACHE_TAGS.home], ["/", "/stories"]);
      return NextResponse.json({ story: updated });
    }

    if (body.kind === "podcast") {
      const parsed = createPodcastSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid podcast episode." }, { status: 400 });
      }
      const d = parsed.data;
      const [updated] = await db
        .update(podcastEpisodes)
        .set({
          title: d.title,
          showName: d.showName,
          hostName: d.hostName,
          summary: d.summary,
          audioUrl: d.audioUrl,
          coverUrl: d.coverUrl,
          durationLabel: d.durationLabel,
          episodeNumber: d.episodeNumber,
        })
        .where(eq(podcastEpisodes.id, id))
        .returning();
      if (!updated) return NextResponse.json({ error: "Podcast episode not found." }, { status: 404 });

      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "podcast.updated",
        entityType: "podcast_episode",
        entityId: updated.id,
        details: { title: updated.title },
      });
      invalidateNewsroomCache([CACHE_TAGS.home], ["/", "/podcasts"]);
      return NextResponse.json({ episode: updated });
    }

    return NextResponse.json({ error: "Unsupported multimedia kind." }, { status: 400 });
  } catch (error) {
    console.error("Multimedia update error:", error);
    return NextResponse.json({ error: "Could not update multimedia item." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { session, errorResponse } = await requireStaff("editor", "media");
  if (errorResponse || !session) return errorResponse!;

  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind");
  const id = Number(searchParams.get("id"));
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
  }

  if (kind === "video") {
    await db.delete(videoStories).where(eq(videoStories.id, id));
    invalidateNewsroomCache([CACHE_TAGS.home], ["/", "/stories"]);
    return NextResponse.json({ ok: true });
  }
  if (kind === "podcast") {
    await db.delete(podcastEpisodes).where(eq(podcastEpisodes.id, id));
    invalidateNewsroomCache([CACHE_TAGS.home], ["/", "/podcasts"]);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Invalid kind." }, { status: 400 });
}
