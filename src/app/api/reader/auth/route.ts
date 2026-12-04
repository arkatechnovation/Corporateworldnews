import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, readers, readerBookmarks, articles } from "@/db";
import {
  getReaderSession,
  hashPassword,
  READER_COOKIE,
  signReaderToken,
  verifyPassword,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

const authSchema = z.object({
  mode: z.enum(["login", "register"]).default("login"),
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(254),
  password: z.string().min(6).max(120),
  edition: z.enum(["India", "Global"]).optional(),
});

export async function GET() {
  const session = await getReaderSession();
  if (!session) return NextResponse.json({ reader: null, savedSlugs: [] });

  const bookmarkRows = await db
    .select({ slug: articles.slug })
    .from(readerBookmarks)
    .innerJoin(articles, eq(readerBookmarks.articleId, articles.id))
    .where(eq(readerBookmarks.readerId, session.id));

  return NextResponse.json({
    reader: session,
    savedSlugs: bookmarkRows.map((b) => b.slug),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = authSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email and password (minimum 6 characters)." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const [existing] = await db
      .select()
      .from(readers)
      .where(eq(readers.email, email))
      .limit(1);

    let readerRow = existing;

    if (parsed.data.mode === "register") {
      if (existing) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in." },
          { status: 409 }
        );
      }
      const displayName = parsed.data.name || email.split("@")[0];
      const [created] = await db
        .insert(readers)
        .values({
          name: displayName,
          email,
          passwordHash: hashPassword(parsed.data.password),
          tier: "free",
          edition: parsed.data.edition ?? "India",
        })
        .returning();
      readerRow = created;
    } else {
      if (!existing || !verifyPassword(parsed.data.password, existing.passwordHash)) {
        return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
      }
      await db
        .update(readers)
        .set({ lastSeenAt: new Date() })
        .where(eq(readers.id, existing.id));
    }

    const token = await signReaderToken({
      sub: String(readerRow.id),
      email: readerRow.email,
      name: readerRow.name,
      tier: readerRow.tier === "premium" ? "premium" : "free",
      edition: readerRow.edition === "Global" ? "Global" : "India",
    });

    const bookmarkRows = await db
      .select({ slug: articles.slug })
      .from(readerBookmarks)
      .innerJoin(articles, eq(readerBookmarks.articleId, articles.id))
      .where(eq(readerBookmarks.readerId, readerRow.id));

    const res = NextResponse.json({
      reader: {
        id: readerRow.id,
        name: readerRow.name,
        email: readerRow.email,
        tier: readerRow.tier,
        edition: readerRow.edition,
      },
      savedSlugs: bookmarkRows.map((b) => b.slug),
    });

    res.cookies.set(READER_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return res;
  } catch {
    return NextResponse.json({ error: "Authentication failed. Please try again." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const session = await getReaderSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const updates: Partial<{ edition: string; tier: string }> = {};
    if (body.edition === "India" || body.edition === "Global") {
      updates.edition = body.edition;
    }
    if (body.tier === "premium" || body.tier === "free") {
      updates.tier = body.tier;
    }

    if (Object.keys(updates).length) {
      await db.update(readers).set(updates).where(eq(readers.id, session.id));
    }

    const nextTier = (updates.tier ?? session.tier) as "free" | "premium";
    const nextEdition = (updates.edition ?? session.edition) as "India" | "Global";

    const token = await signReaderToken({
      sub: String(session.id),
      email: session.email,
      name: session.name,
      tier: nextTier,
      edition: nextEdition,
    });

    const res = NextResponse.json({
      reader: { ...session, tier: nextTier, edition: nextEdition },
    });
    res.cookies.set(READER_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Unable to update profile." }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(READER_COOKIE);
  return res;
}
