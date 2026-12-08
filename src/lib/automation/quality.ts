import { extractPlainText } from "@/lib/tiptap";
import type { ArticleContentDoc } from "@/lib/types";
import type { PublishingMode, QualityEvaluation } from "./types";

const EXTRACTION_ARTIFACTS = [
  /cookie policy/i,
  /subscribe to continue reading/i,
  /enable javascript/i,
  /all rights reserved/i,
  /404 not found/i,
  /access denied/i,
  /cloudflare/i,
];

const SENSITIVE_PII_PATTERNS = [
  /\b\d{4}\s?\d{4}\s?\d{4}\b/, // Aadhaar-like 12-digit pattern
  /\b[A-Z]{5}\d{4}[A-Z]\b/, // PAN-like pattern
];

const UNSAFE_HTML_PATTERN = /<script|<iframe|<object|<embed|javascript:|onerror=|onload=/i;

export function evaluateArticleQuality(params: {
  title: string;
  summary: string;
  contentBlocks: ArticleContentDoc;
  publishingMode: PublishingMode;
  attributionText: string | null;
  imageUrl: string;
  hasVerifiedImageRights: boolean;
  slug: string;
  publishedAt: Date | null;
}): QualityEvaluation {
  const failures: string[] = [];
  const warnings: string[] = [];
  let score = 100;

  const title = params.title.trim();
  const summary = params.summary.trim();
  const plainText = extractPlainText(params.contentBlocks);
  const words = plainText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  if (title.length < 12 || title.length > 260) {
    failures.push(`Headline length (${title.length}) outside valid range [12..260].`);
    score -= 25;
  }

  if (summary.length < 20) {
    failures.push("Summary is too short or empty.");
    score -= 15;
  }

  if (!params.contentBlocks || params.contentBlocks.type !== "doc" || !Array.isArray(params.contentBlocks.content) || params.contentBlocks.content.length === 0) {
    failures.push("Invalid or empty TipTap ArticleContentDoc.");
    score -= 40;
  }

  const minWords = params.publishingMode === "LINK_ONLY" || params.publishingMode === "METADATA_ONLY" ? 12 : 45;
  if (wordCount < minWords) {
    failures.push(`Article body word count (${wordCount}) is below minimum (${minWords}) for ${params.publishingMode}.`);
    score -= 30;
  }

  if (UNSAFE_HTML_PATTERN.test(plainText) || UNSAFE_HTML_PATTERN.test(title) || UNSAFE_HTML_PATTERN.test(summary)) {
    failures.push("Unsafe HTML/script pattern detected in content.");
    score -= 50;
  }

  for (const rx of EXTRACTION_ARTIFACTS) {
    if (rx.test(plainText.slice(0, 800))) {
      failures.push(`Extraction artifact detected (${rx.source}).`);
      score -= 30;
      break;
    }
  }

  for (const pii of SENSITIVE_PII_PATTERNS) {
    if (pii.test(plainText)) {
      failures.push("Potential sensitive personal identifier detected; quarantined for review.");
      score -= 40;
      break;
    }
  }

  if (!params.attributionText?.trim()) {
    failures.push("Mandatory source attribution is missing.");
    score -= 25;
  }

  if (!params.imageUrl || !params.hasVerifiedImageRights) {
    failures.push("Missing featured image or unverified image copyright.");
    score -= 25;
  }

  if (!params.slug || params.slug.length < 3) {
    failures.push("Invalid URL slug.");
    score -= 15;
  }

  if (!params.publishedAt || Number.isNaN(params.publishedAt.getTime())) {
    warnings.push("Missing original publication timestamp; using discovery time.");
    score -= 5;
  }

  const passed = failures.length === 0 && score >= 60;
  const quarantine = failures.some((f) =>
    f.includes("sensitive personal") ||
    f.includes("Unsafe HTML") ||
    f.includes("Extraction artifact") ||
    f.includes("word count")
  );

  return {
    passed,
    quarantine: !passed && quarantine,
    score: Math.max(0, score),
    failures,
    warnings,
    wordCount,
  };
}
