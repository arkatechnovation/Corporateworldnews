"use client";
import { useState } from "react";
import { Bookmark, Share2, Link2, Check, Type } from "lucide-react";
import { useReader } from "@/components/reader-provider";

export function ArticleTools({ slug, title }: { slug: string; title: string }) {
  const { saved, toggleSaved } = useReader();
  const [copied, setCopied] = useState(false);
  const [large, setLarge] = useState(false);
  async function share() { const url = `${window.location.origin}/article/${slug}`; if (navigator.share) { try { await navigator.share({ title, url }); return; } catch {} } try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { window.prompt("Copy this article link", url); } }
  return <div className="article-tools"><span className="share-label">{copied ? "Link copied" : "Share this story"}</span><button className={`icon-button ${saved.includes(slug) ? "saved" : ""}`} onClick={() => toggleSaved(slug)} aria-label={saved.includes(slug) ? "Remove saved story" : "Save story"} title={saved.includes(slug) ? "Saved to your reading list" : "Save for later"}><Bookmark size={16} fill={saved.includes(slug) ? "currentColor" : "none"} /></button><button className="icon-button" onClick={share} aria-label="Share article">{copied ? <Check size={16} /> : <Share2 size={16} />}</button><button className="icon-button" onClick={() => { setLarge(!large); document.querySelector(".article-body")?.classList.toggle("large-text", !large); }} aria-label="Toggle larger article text" aria-pressed={large}><Type size={17} /></button></div>;
}
