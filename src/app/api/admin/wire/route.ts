import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, newsWireItems, articles, categories, authors, articleRevisions } from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";
import { buildWireParagraphs, scrapeArticleDetails, syncOpenNewsWires } from "@/lib/open-data";
import { buildEditorialDoc, extractPlainText } from "@/lib/tiptap";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireStaff("reporter", "wire");
  if (errorResponse) return errorResponse;

  const items = await db
    .select()
    .from(newsWireItems)
    .orderBy(desc(newsWireItems.publishedAt), desc(newsWireItems.id))
    .limit(80);

  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireStaff("reporter", "wire");
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await request.json();

    if (body.action === "sync") {
      const result = await syncOpenNewsWires();
      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "wire.sync",
        entityType: "news_wire_items",
        details: result,
      });
      const items = await db
        .select()
        .from(newsWireItems)
        .orderBy(desc(newsWireItems.publishedAt), desc(newsWireItems.id))
        .limit(80);
      return NextResponse.json({ result, items });
    }

    if (body.action === "import") {
      const wireId = Number(body.wireId);
      const [wire] = await db
        .select()
        .from(newsWireItems)
        .where(eq(newsWireItems.id, wireId))
        .limit(1);

      if (!wire) {
        return NextResponse.json({ error: "Wire item not found." }, { status: 404 });
      }
      if (wire.importedArticleId) {
        return NextResponse.json({ articleId: wire.importedArticleId });
      }

      const [cats, auths] = await Promise.all([
        db.select().from(categories),
        db.select().from(authors),
      ]);

      const lowerCat = wire.category.toLowerCase();
      const matchedCat =
        cats.find((c) => lowerCat.includes(c.slug)) ??
        cats.find((c) => lowerCat.includes("policy") && c.slug === "economy") ??
        cats[0];
      const author = auths[0];
      if (!matchedCat || !author) {
        return NextResponse.json({ error: "Seed categories and authors first." }, { status: 400 });
      }

      const summary = wire.summary || wire.title;
      const scraped = await scrapeArticleDetails(wire.url, { timeoutMs: 5000, maxParagraphs: 12 });
      const paragraphs = buildWireParagraphs(summary, scraped.paragraphs);
      const doc = buildEditorialDoc({
        paragraphs: [
          ...(paragraphs.length ? paragraphs : [summary]),
          `This developing briefing was sourced from ${wire.source} (${wire.category}). Our editorial desk is adding deeper corporate and market context.`,
          `Source reference: ${wire.url}`,
        ],
        sectionTitle: "Background & context",
        closingTitle: "Key implications",
      });

      const baseSlug = slugify(wire.title).slice(0, 120) || `wire-${wire.id}`;
      const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
      const fallbackImg =
        wire.imageUrl ||
        scraped.imageUrl ||
        "https://images.pexels.com/photos/38892300/pexels-photo-38892300.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=1100";

      const [created] = await db
        .insert(articles)
        .values({
          slug,
          title: wire.title,
          summary,
          kicker: wire.source.toUpperCase(),
          format: "news",
          categoryId: matchedCat.id,
          topic: wire.category,
          authorId: author.id,
          imageUrl: fallbackImg,
          imageAlt: wire.title,
          imageCredit: `Source: ${wire.source}`,
          contentBlocks: doc,
          keyTakeaways: [
            `Reported via ${wire.source} wire feed.`,
            "Draft awaiting editorial review and additional market commentary.",
          ],
          plainText: extractPlainText(doc),
          readTime: 3,
          status: "draft",
          edition: "both",
          updatedBy: session.id,
        })
        .returning();

      await db.insert(articleRevisions).values({
        articleId: created.id,
        editorId: session.id,
        editorName: session.name,
        title: created.title,
        summary: created.summary,
        contentBlocks: created.contentBlocks,
        changeSummary: `Imported from ${wire.source}`,
      });

      await db
        .update(newsWireItems)
        .set({ importedArticleId: created.id })
        .where(eq(newsWireItems.id, wire.id));

      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "wire.import_draft",
        entityType: "article",
        entityId: created.id,
        details: { wireId: wire.id, source: wire.source },
      });

      return NextResponse.json({ articleId: created.id });
    }

    return NextResponse.json({ error: "Unsupported wire action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Wire operation failed." },
      { status: 500 }
    );
  }
}
