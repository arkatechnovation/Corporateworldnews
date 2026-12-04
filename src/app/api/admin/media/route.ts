import { NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { db, mediaAssets } from "@/db";
import { requireStaff, recordAudit } from "@/lib/admin-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireStaff("reporter", "media");
  if (errorResponse) return errorResponse;

  const assets = await db.select().from(mediaAssets).orderBy(desc(mediaAssets.createdAt)).limit(100);
  return NextResponse.json({ assets });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireStaff("reporter", "media");
  if (errorResponse || !session) return errorResponse!;

  try {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const altText = String(formData.get("altText") || "Editorial image").trim();
      const credit = String(formData.get("credit") || session.name).trim();

      if (!(file instanceof File) || file.size === 0) {
        return NextResponse.json({ error: "Please attach a valid image file." }, { status: 400 });
      }
      if (!file.type.startsWith("image/")) {
        return NextResponse.json({ error: "Only image uploads are supported." }, { status: 400 });
      }
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ error: "Image must be under 10 MB." }, { status: 400 });
      }

      const ext = path.extname(file.name) || ".jpg";
      const safeName = `${Date.now()}-${randomUUID().slice(0, 8)}${ext}`;
      const uploadDir = path.join(process.cwd(), "public", "uploads");
      await mkdir(uploadDir, { recursive: true });
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(path.join(uploadDir, safeName), buffer);

      const url = `/uploads/${safeName}`;
      const [asset] = await db
        .insert(mediaAssets)
        .values({
          url,
          storageKey: safeName,
          filename: file.name,
          mimeType: file.type,
          altText,
          credit,
          sourceType: "upload",
          uploadedBy: session.id,
        })
        .returning();

      await recordAudit({
        staffUserId: session.id,
        staffName: session.name,
        action: "media.upload",
        entityType: "media_asset",
        entityId: asset.id,
      });

      return NextResponse.json({ asset }, { status: 201 });
    }

    const body = await request.json();
    const url = String(body.url || "").trim();
    if (!url.startsWith("http") && !url.startsWith("/")) {
      return NextResponse.json({ error: "Valid image URL is required." }, { status: 400 });
    }

    const [asset] = await db
      .insert(mediaAssets)
      .values({
        url,
        filename: String(body.filename || "external-image.jpg"),
        mimeType: "image/jpeg",
        altText: String(body.altText || "Editorial photo"),
        credit: String(body.credit || "External"),
        sourceType: "external",
        uploadedBy: session.id,
      })
      .returning();

    return NextResponse.json({ asset }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireStaff("editor", "media");
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get("id"));
  if (!Number.isFinite(id)) return NextResponse.json({ error: "ID required." }, { status: 400 });

  await db.delete(mediaAssets).where(eq(mediaAssets.id, id));
  return NextResponse.json({ ok: true });
}
