import type { ArticleContentDoc, TiptapNode } from "@/lib/types";

export function textNode(text: string, marks?: TiptapNode["marks"]): TiptapNode {
  return marks && marks.length ? { type: "text", text, marks } : { type: "text", text };
}

export function paragraphNode(text: string): TiptapNode {
  return { type: "paragraph", content: text ? [textNode(text)] : [] };
}

export function headingNode(text: string, level = 2): TiptapNode {
  return { type: "heading", attrs: { level }, content: [textNode(text)] };
}

export function blockquoteNode(text: string): TiptapNode {
  return { type: "blockquote", content: [paragraphNode(text)] };
}

export function buildEditorialDoc(params: {
  paragraphs: string[];
  sectionTitle?: string;
  quote?: string;
  closingTitle?: string;
}): ArticleContentDoc {
  const nodes: TiptapNode[] = [];
  const list = params.paragraphs.filter(Boolean);
  if (list[0]) nodes.push(paragraphNode(list[0]));
  if (list[1]) nodes.push(paragraphNode(list[1]));
  if (params.sectionTitle) nodes.push(headingNode(params.sectionTitle, 2));
  if (list[2]) nodes.push(paragraphNode(list[2]));
  if (params.quote) nodes.push(blockquoteNode(params.quote));
  if (list[3]) nodes.push(paragraphNode(list[3]));
  if (list[4]) nodes.push(paragraphNode(list[4]));
  if (params.closingTitle) nodes.push(headingNode(params.closingTitle, 2));
  for (let i = 5; i < list.length; i += 1) {
    nodes.push(paragraphNode(list[i]));
  }
  return { type: "doc", content: nodes.length ? nodes : [paragraphNode("")] };
}

export function extractPlainText(doc: ArticleContentDoc | null | undefined): string {
  if (!doc || !Array.isArray(doc.content)) return "";
  const chunks: string[] = [];
  const walk = (node: TiptapNode) => {
    if (typeof node.text === "string") chunks.push(node.text);
    if (Array.isArray(node.content)) node.content.forEach(walk);
  };
  doc.content.forEach(walk);
  return chunks.join(" ").replace(/\s+/g, " ").trim();
}

export function estimateReadTime(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.ceil(words / 200));
}

export function ensureValidDoc(input: unknown): ArticleContentDoc {
  if (
    input &&
    typeof input === "object" &&
    "type" in input &&
    (input as { type?: unknown }).type === "doc" &&
    Array.isArray((input as { content?: unknown }).content)
  ) {
    return input as ArticleContentDoc;
  }
  if (typeof input === "string") {
    const paragraphs = input
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    return {
      type: "doc",
      content: paragraphs.length ? paragraphs.map(paragraphNode) : [paragraphNode("")],
    };
  }
  return { type: "doc", content: [paragraphNode("")] };
}
