import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaff } from "@/lib/admin-helpers";
import { extractPlainText } from "@/lib/tiptap";

export const dynamic = "force-dynamic";

const aiRequestSchema = z.object({
  title: z.string().trim().optional().default(""),
  summary: z.string().trim().optional().default(""),
  topic: z.string().trim().optional().default("Business"),
  contentBlocks: z.any().optional(),
});

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 24);
}

function buildDeterministicSuggestions(title: string, summary: string, topic: string, bodyText: string) {
  const sentences = splitSentences(bodyText);
  const cleanTitle = title.trim() || `${topic} Market & Policy Update`;

  const seoTitleBase = cleanTitle.length > 58 ? `${cleanTitle.slice(0, 55).trim()}…` : cleanTitle;
  const seoTitle = seoTitleBase.includes("|") ? seoTitleBase : `${seoTitleBase} | Corporate News`;

  const rawDesc = summary.trim() || sentences[0] || bodyText.slice(0, 155) || `${cleanTitle} — latest corporate & market analysis.`;
  const seoDescription = rawDesc.length > 155 ? `${rawDesc.slice(0, 152).trim()}…` : rawDesc;

  const generatedSummary =
    sentences.slice(0, 2).join(" ") ||
    summary.trim() ||
    `${cleanTitle}: key developments, market impact, and institutional outlook across ${topic}.`;

  const keyTakeaways =
    sentences.length >= 3
      ? [sentences[0], sentences[Math.floor(sentences.length / 2)], sentences[sentences.length - 1]]
      : [
          sentences[0] || `Core development: ${cleanTitle}.`,
          `Sector focus: Implications for ${topic} stakeholders and institutional investors.`,
          `Market watch: Analysts are tracking near-term guidance and regulatory signals.`,
        ];

  const headlineVariants = [
    cleanTitle,
    `${topic} Brief: ${cleanTitle}`,
    `What ${cleanTitle.replace(/\.$/, "")} Means for Markets & Investors`,
  ];

  return {
    provider: "local-editorial-nlp",
    seoTitle: seoTitle.slice(0, 120),
    seoDescription: seoDescription.slice(0, 220),
    summary: generatedSummary.slice(0, 500),
    keyTakeaways: keyTakeaways.map((t) => (t.length > 180 ? `${t.slice(0, 177).trim()}…` : t)),
    headlineVariants: Array.from(new Set(headlineVariants)),
  };
}

export async function POST(request: Request) {
  const { errorResponse } = await requireStaff("reporter", "articles");
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = aiRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const { title, summary, topic, contentBlocks } = parsed.data;
    const bodyText = contentBlocks ? extractPlainText(contentBlocks) : "";

    const openAiKey = process.env.OPENAI_API_KEY;
    if (openAiKey) {
      const prompt = `You are a senior financial & corporate news editor. Given this draft:\nTitle: ${title}\nTopic: ${topic}\nSummary: ${summary}\nBody:\n${bodyText.slice(0, 4000)}\n\nReturn strict JSON with keys:\n- seoTitle (<= 65 chars)\n- seoDescription (<= 155 chars)\n- summary (concise 2-sentence deck)\n- keyTakeaways (array of 3 concise bullet strings)\n- headlineVariants (array of 3 A/B headline strings)`;
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
          temperature: 0.4,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const content = json.choices?.[0]?.message?.content;
        if (content) {
          const aiData = JSON.parse(content);
          return NextResponse.json({ provider: "openai", ...aiData });
        }
      }
    }

    return NextResponse.json(buildDeterministicSuggestions(title, summary, topic, bodyText));
  } catch (error) {
    console.error("AI assistant error:", error);
    return NextResponse.json({ error: "Could not generate editorial suggestions." }, { status: 500 });
  }
}
