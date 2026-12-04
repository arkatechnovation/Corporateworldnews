"use client";
import { useEffect, useState } from "react";
import { Bookmark, Share2, Check, Type, Volume2, VolumeX } from "lucide-react";
import { useReader } from "@/components/reader-provider";

export function ArticleTools({
  slug,
  title,
  summary = "",
}: {
  slug: string;
  title: string;
  summary?: string;
}) {
  const { saved, toggleSaved } = useReader();
  const [copied, setCopied] = useState(false);
  const [large, setLarge] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [slug]);

  async function share() {
    const url = `${window.location.origin}/article/${slug}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Copy this article link", url);
    }
  }

  function toggleAudio() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const bodyText = document.querySelector(".article-body")?.textContent || "";
    const utterance = new SpeechSynthesisUtterance(`${title}. ${summary}. ${bodyText.slice(0, 3500)}`);
    utterance.rate = 1.02;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  }

  return (
    <div className="article-tools">
      <span className="share-label">{copied ? "Link copied" : "Share this story"}</span>
      <button
        type="button"
        className={`icon-button ${speaking ? "saved" : ""}`}
        onClick={toggleAudio}
        aria-label={speaking ? "Stop audio narration" : "Listen to article"}
        title={speaking ? "Stop listening" : "Listen to story"}
      >
        {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>
      <button
        type="button"
        className={`icon-button ${saved.includes(slug) ? "saved" : ""}`}
        onClick={() => toggleSaved(slug)}
        aria-label={saved.includes(slug) ? "Remove saved story" : "Save story"}
        title={saved.includes(slug) ? "Saved to your reading list" : "Save for later"}
      >
        <Bookmark size={16} fill={saved.includes(slug) ? "currentColor" : "none"} />
      </button>
      <button type="button" className="icon-button" onClick={share} aria-label="Share article">
        {copied ? <Check size={16} /> : <Share2 size={16} />}
      </button>
      <button
        type="button"
        className="icon-button"
        onClick={() => {
          setLarge(!large);
          document.querySelector(".article-body")?.classList.toggle("large-text", !large);
        }}
        aria-label="Toggle larger article text"
        aria-pressed={large}
      >
        <Type size={17} />
      </button>
    </div>
  );
}
