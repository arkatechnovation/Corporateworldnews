export function cn(...classes: (string | false | undefined | null)[]) { return classes.filter(Boolean).join(" "); }
export function formatDate(date = new Date()) { return date.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }); }
export function publicationDate(short = false) { return new Date().toLocaleDateString("en-GB", { day: "numeric", month: short ? "short" : "long", year: "numeric", timeZone: "Asia/Kolkata" }); }
export function articleUrl(slug: string) { return `/article/${slug}`; }
export function categoryUrl(slug: string) { return `/${slug}`; }
export function timeMinutes(time: string) { const value = parseInt(time) || 0; return time.includes("day") ? value * 1440 : time.includes("hour") ? value * 60 : value; }
export function searchMatches(text: string, query: string) { const normalized = query.trim().toLowerCase(); if (!normalized) return true; if (normalized.length <= 2) return new RegExp(`\\b${normalized}\\b`, "i").test(text); return text.toLowerCase().includes(normalized); }
export function slugify(value: string) { return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
