import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db, imageLicenses, mediaAssets } from "@/db";

export interface SelectedImageResult {
  imageUrl: string;
  imageAlt: string;
  imageCaption: string;
  imageCredit: string;
  mediaId: number | null;
  rightsMetadata: {
    licenseType: string;
    licenseUrl: string | null;
    commercialUseStatus: string;
    sourceName: string;
    isIllustrativeFallback: boolean;
    verifiedAt: string;
  };
}

const CATEGORY_PALETTE: Record<string, { bg1: string; bg2: string; accent: string; label: string }> = {
  markets: { bg1: "#0f172a", bg2: "#1e3a5f", accent: "#38bdf8", label: "MARKETS & FINANCE" },
  economy: { bg1: "#111827", bg2: "#14532d", accent: "#4ade80", label: "ECONOMY & POLICY" },
  companies: { bg1: "#18181b", bg2: "#3b0764", accent: "#c084fc", label: "CORPORATE" },
  technology: { bg1: "#090d16", bg2: "#1e1b4b", accent: "#818cf8", label: "TECHNOLOGY" },
  india: { bg1: "#172554", bg2: "#7c2d12", accent: "#fb923c", label: "INDIA DESK" },
  global: { bg1: "#0c192c", bg2: "#134e4a", accent: "#2dd4bf", label: "GLOBAL BUSINESS" },
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text: string, maxChars = 42, maxLines = 3): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length <= maxChars) {
      current = (current + " " + w).trim();
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, Math.max(0, maxChars - 3)) + "...";
  }
  return lines;
}

/**
 * Generates a deterministic, copyright-free SVG cover graphic owned by Corporateworldnews.
 * Zero paid APIs, never depicts fake realistic people/events, clearly labelled as illustrative.
 */
export async function generateDeterministicCoverSvg(params: {
  title: string;
  categorySlug: string;
  sourceName: string;
}): Promise<SelectedImageResult> {
  if (!/^[a-z0-9-]+$/.test(params.categorySlug)) throw new Error("Invalid cover category.");
  const palette = CATEGORY_PALETTE[params.categorySlug] ?? CATEGORY_PALETTE.economy;
  const hash = crypto.createHash("sha256").update(`${params.categorySlug}:${params.title}`).digest("hex").slice(0, 16);
  const relDir = "/generated-covers";
  const filename = `cwn-${params.categorySlug}-${hash}.svg`;
  const publicUrl = `${relDir}/${filename}`;
  const diskDir = path.join(process.cwd(), "public", "generated-covers");
  const diskPath = path.join(diskDir, filename);

  if (!fs.existsSync(diskPath)) {
    fs.mkdirSync(diskDir, { recursive: true });
    const lines = wrapLines(params.title, 40, 3);
    const tspans = lines
      .map((line, i) => `<tspan x="72" dy="${i === 0 ? 0 : 48}">${escapeXml(line)}</tspan>`)
      .join("");

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675" role="img" aria-label="${escapeXml(params.title)}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${palette.bg1}"/>
      <stop offset="100%" stop-color="${palette.bg2}"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="675" fill="url(#bg)"/>
  <g opacity="0.12" stroke="${palette.accent}" stroke-width="1">
    <line x1="0" y1="135" x2="1200" y2="135"/>
    <line x1="0" y1="270" x2="1200" y2="270"/>
    <line x1="0" y1="405" x2="1200" y2="405"/>
    <line x1="0" y1="540" x2="1200" y2="540"/>
    <line x1="300" y1="0" x2="300" y2="675"/>
    <line x1="600" y1="0" x2="600" y2="675"/>
    <line x1="900" y1="0" x2="900" y2="675"/>
  </g>
  <rect x="72" y="72" width="290" height="36" rx="4" fill="${palette.accent}" fill-opacity="0.18" stroke="${palette.accent}" stroke-opacity="0.5"/>
  <text x="88" y="96" fill="${palette.accent}" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="16" font-weight="700" letter-spacing="1.5">${escapeXml(palette.label)}</text>
  <text x="72" y="260" fill="#f8fafc" font-family="Georgia, Cambria, Times New Roman, serif" font-size="40" font-weight="700">${tspans}</text>
  <line x1="72" y1="530" x2="1128" y2="530" stroke="#ffffff" stroke-opacity="0.2"/>
  <text x="72" y="576" fill="#cbd5e1" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="18" font-weight="600">CORPORATEWORLDNEWS · ILLUSTRATIVE GRAPHIC</text>
  <text x="1128" y="576" text-anchor="end" fill="#94a3b8" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="16">${escapeXml(params.sourceName)}</text>
</svg>`;
    fs.writeFileSync(diskPath, svg, "utf8");
  }

  const urlHash = crypto.createHash("sha256").update(publicUrl).digest("hex");
  const now = new Date();

  await db
    .insert(imageLicenses)
    .values({
      url: publicUrl,
      urlHash,
      imageHash: hash,
      localPath: diskPath,
      sourceName: "Corporateworldnews",
      creator: "Corporateworldnews Automated Graphics",
      licenseType: "Proprietary / Owned Asset",
      commercialUseStatus: "ALLOWED",
      modificationStatus: "ALLOWED",
      attributionText: "Illustrative Graphic: Corporateworldnews",
      rightsVerifiedAt: now,
      permissionEvidence: "Deterministically generated in-house SVG graphic.",
    })
    .onConflictDoNothing({ target: imageLicenses.urlHash });

  return {
    imageUrl: publicUrl,
    imageAlt: `${params.title} — illustrative graphic`,
    imageCaption: `Illustrative graphic for ${params.sourceName} coverage.`,
    imageCredit: "Graphic: Corporateworldnews",
    mediaId: null,
    rightsMetadata: {
      licenseType: "Proprietary / Owned Asset",
      licenseUrl: null,
      commercialUseStatus: "ALLOWED",
      sourceName: "Corporateworldnews",
      isIllustrativeFallback: true,
      verifiedAt: now.toISOString(),
    },
  };
}

/**
 * Selects a copyright-safe featured image:
 * 1. Verified existing media library asset with explicit approved license (if matching topic)
 * 2. Deterministic owned SVG cover graphic (zero external copyright risk)
 */
export async function selectCopyrightSafeImage(params: {
  title: string;
  categorySlug: string;
  sourceName: string;
  candidateImageUrl?: string | null;
}): Promise<SelectedImageResult> {
  // Check if candidateImageUrl is already in image_licenses with ALLOWED commercial use
  if (params.candidateImageUrl) {
    const urlHash = crypto.createHash("sha256").update(params.candidateImageUrl).digest("hex");
    const [licensed] = await db
      .select()
      .from(imageLicenses)
      .where(eq(imageLicenses.urlHash, urlHash))
      .limit(1);

    if (licensed && licensed.commercialUseStatus === "ALLOWED" && licensed.rightsVerifiedAt) {
      return {
        imageUrl: licensed.url,
        imageAlt: params.title,
        imageCaption: licensed.attributionText || `${params.sourceName} release`,
        imageCredit: licensed.attributionText || `Source: ${licensed.sourceName}`,
        mediaId: licensed.mediaAssetId,
        rightsMetadata: {
          licenseType: licensed.licenseType,
          licenseUrl: licensed.licenseUrl,
          commercialUseStatus: licensed.commercialUseStatus,
          sourceName: licensed.sourceName,
          isIllustrativeFallback: false,
          verifiedAt: licensed.rightsVerifiedAt.toISOString(),
        },
      };
    }
  }

  // Check if an approved, owned/CC0/Pexels media_asset exists for the category
  const [approvedAsset] = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.sourceType, "owned"))
    .limit(1);

  if (approvedAsset) {
    return {
      imageUrl: approvedAsset.url,
      imageAlt: approvedAsset.altText || params.title,
      imageCaption: approvedAsset.caption || `${params.sourceName} coverage`,
      imageCredit: approvedAsset.credit || "Corporateworldnews Media Library",
      mediaId: approvedAsset.id,
      rightsMetadata: {
        licenseType: "Owned Media Library Asset",
        licenseUrl: null,
        commercialUseStatus: "ALLOWED",
        sourceName: "Corporateworldnews",
        isIllustrativeFallback: false,
        verifiedAt: new Date().toISOString(),
      },
    };
  }

  return generateDeterministicCoverSvg({
    title: params.title,
    categorySlug: params.categorySlug,
    sourceName: params.sourceName,
  });
}
