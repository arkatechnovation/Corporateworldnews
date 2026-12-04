import type { PublicArticle } from "@/lib/types";

export function wireHref(id: number) {
  return `/wire/${id}`;
}

export function storyHref(story: PublicArticle) {
  return story.sourceUrl ? wireHref(-story.id) : `/article/${story.slug}`;
}

export function cn(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function toIstParts(dateInput: Date | string) {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const ist = new Date(d.getTime() + 330 * 60 * 1000);
  const h24 = ist.getUTCHours();
  const h12 = h24 % 12 || 12;
  const ampm = h24 >= 12 ? "PM" : "AM";
  const mins = String(ist.getUTCMinutes()).padStart(2, "0");
  return {
    weekday: WEEKDAYS[ist.getUTCDay()],
    day: ist.getUTCDate(),
    monthLong: MONTHS_LONG[ist.getUTCMonth()],
    monthShort: MONTHS_SHORT[ist.getUTCMonth()],
    year: ist.getUTCFullYear(),
    clock12: `${String(h12).padStart(2, "0")}:${mins} ${ampm}`,
  };
}

export function formatDate(date = new Date()) {
  const p = toIstParts(date);
  return `${p.weekday}, ${p.day} ${p.monthLong} ${p.year}`;
}

export function publicationDate(short = false) {
  const p = toIstParts(new Date());
  return `${p.day} ${short ? p.monthShort : p.monthLong} ${p.year}`;
}

export function articleUrl(slug: string) {
  return `/article/${slug}`;
}

export function categoryUrl(slug: string) {
  return `/${slug}`;
}

export function timeMinutes(time: string) {
  const value = parseInt(time, 10) || 0;
  return time.includes("day") ? value * 1440 : time.includes("hour") ? value * 60 : value;
}

export function searchMatches(text: string, query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  if (normalized.length <= 2) {
    const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`, "i").test(text);
  }
  return text.toLowerCase().includes(normalized);
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function formatRelativeTimeClient(iso: string | null | undefined): string {
  if (!iso) return "Live";
  const p = toIstParts(iso);
  return `${p.day} ${p.monthShort} · ${p.clock12} IST`;
}

export function formatIstClock(iso: string): string {
  return toIstParts(iso).clock12;
}

export function matchesTopic(article: PublicArticle, topic: string) {
  if (topic === "All") return true;
  const text = `${article.category} ${article.categoryShort} ${article.topic} ${article.title} ${article.summary}`.toLowerCase();
  if (text.includes(topic.toLowerCase())) return true;
  const aliases: Record<string, string[]> = {
    "Government Policy": ["budget", "tax", "rbi", "policy"],
    Innovation: ["ai", "artificial intelligence", "technology"],
    Finance: ["bank", "credit", "fund", "investment"],
    Entrepreneurship: ["founder", "small business", "msme"],
    "Global Markets": ["global", "fed", "markets"],
    "Company News": ["company", "group", "reliance", "tcs", "itc", "adani"],
  };
  return (aliases[topic] || []).some((term) => text.includes(term));
}
