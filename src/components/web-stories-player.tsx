"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Film, Play, X } from "lucide-react";
import type { VideoStoryItem } from "@/lib/multimedia";

function getYoutubeId(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return v;
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts[0] === "shorts" || parts[0] === "embed") return parts[1] ?? null;
    }
    if (u.hostname === "youtu.be") {
      return u.pathname.replace(/^\//, "").split("/")[0] || null;
    }
  } catch {
    return null;
  }
  return null;
}

function getSafePosterUrl(story: VideoStoryItem): string {
  const ytFromPoster = getYoutubeId(story.posterUrl);
  if (ytFromPoster) return `https://img.youtube.com/vi/${ytFromPoster}/hqdefault.jpg`;
  if (story.posterUrl) return story.posterUrl;
  const ytFromVideo = getYoutubeId(story.videoUrl);
  if (ytFromVideo) return `https://img.youtube.com/vi/${ytFromVideo}/hqdefault.jpg`;
  return "";
}

export function WebStoriesPlayer({ stories }: { stories: VideoStoryItem[] }) {
  const [activeStory, setActiveStory] = useState<VideoStoryItem | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [category, setCategory] = useState("All");

  const categories = ["All", ...Array.from(new Set(stories.map((s) => s.category)))];
  const filtered = category === "All" ? stories : stories.filter((s) => s.category === category);

  useEffect(() => {
    if (!activeStory) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveStory(null);
      if (e.key === "ArrowRight") {
        setSlideIdx((i) => Math.min((activeStory.slides.length || 1) - 1, i + 1));
      }
      if (e.key === "ArrowLeft") {
        setSlideIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeStory]);

  function openStory(story: VideoStoryItem) {
    setActiveStory(story);
    setSlideIdx(0);
  }

  return (
    <div>
      <div className="feed-filters" style={{ marginBottom: 24 }}>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            className={category === cat ? "active" : ""}
            onClick={() => setCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
          gap: 20,
          marginBottom: 48,
        }}
      >
        {filtered.map((story) => (
          <article
            key={story.id}
            onClick={() => openStory(story)}
            style={{
              position: "relative",
              aspectRatio: "9 / 15",
              overflow: "hidden",
              cursor: "pointer",
              border: "1px solid var(--line)",
              background: "#111",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getSafePosterUrl(story)}
              alt={story.title}
              style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.82 }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.88) 100%)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                padding: 16,
                color: "#fff",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span
                  style={{
                    fontSize: 9,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    background: "rgba(217,167,96,0.92)",
                    color: "#151515",
                    padding: "3px 7px",
                    fontWeight: 700,
                  }}
                >
                  {story.category}
                </span>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    fontSize: 10,
                    background: "rgba(0,0,0,0.6)",
                    padding: "3px 7px",
                  }}
                >
                  {story.videoUrl ? <Play size={10} /> : <Film size={10} />}
                  {story.durationLabel}
                </span>
              </div>

              <div>
                <h2 style={{ fontSize: 20, lineHeight: 1.18, color: "#fff", marginBottom: 8 }}>{story.title}</h2>
                <p style={{ fontSize: 11, color: "#ddd", lineHeight: 1.5 }}>{story.summary}</p>
              </div>
            </div>
          </article>
        ))}
      </div>

      {activeStory && (
        <div
          className="dialog-backdrop"
          style={{ alignItems: "center", padding: 16 }}
          onClick={() => setActiveStory(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              width: "min(410px, 100%)",
              aspectRatio: "9 / 16",
              maxHeight: "88vh",
              background: "#111",
              color: "#fff",
              overflow: "hidden",
              border: "1px solid #333",
              boxShadow: "0 24px 80px rgba(0,0,0,0.65)",
            }}
          >
            <button
              type="button"
              onClick={() => setActiveStory(null)}
              aria-label="Close story"
              style={{
                position: "absolute",
                top: 16,
                right: 12,
                zIndex: 20,
                width: 32,
                height: 32,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(0,0,0,0.6)",
                color: "#fff",
                borderRadius: "50%",
              }}
            >
              <X size={16} />
            </button>

            {activeStory.videoUrl ? (
              (() => {
                const ytId = getYoutubeId(activeStory.videoUrl);
                if (ytId) {
                  return (
                    <iframe
                      src={`https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`}
                      title={activeStory.title}
                      allow="autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                      style={{ width: "100%", height: "100%", border: 0, background: "#000" }}
                    />
                  );
                }
                return (
                  <video
                    src={activeStory.videoUrl}
                    poster={getSafePosterUrl(activeStory)}
                    controls
                    autoPlay
                    playsInline
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                );
              })()
            ) : (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeStory.slides[slideIdx]?.imageUrl || activeStory.posterUrl}
                  alt={activeStory.title}
                  style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.55 }}
                />

                {activeStory.slides.length > 0 && (
                  <div
                    style={{
                      position: "absolute",
                      top: 10,
                      left: 12,
                      right: 52,
                      display: "grid",
                      gridTemplateColumns: `repeat(${activeStory.slides.length}, 1fr)`,
                      gap: 4,
                      zIndex: 15,
                    }}
                  >
                    {activeStory.slides.map((_, idx) => (
                      <div
                        key={idx}
                        style={{
                          height: 3,
                          background: idx <= slideIdx ? "var(--gold)" : "rgba(255,255,255,0.3)",
                        }}
                      />
                    ))}
                  </div>
                )}

                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "linear-gradient(180deg, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.92) 100%)",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                    padding: 22,
                    gap: 12,
                  }}
                >
                  <span className="eyebrow" style={{ color: "var(--gold)" }}>
                    {activeStory.category} · {slideIdx + 1}/{Math.max(1, activeStory.slides.length)}
                  </span>
                  <h2 style={{ fontSize: 24, lineHeight: 1.15, color: "#fff" }}>
                    {activeStory.slides[slideIdx]?.headline || activeStory.title}
                  </h2>
                  <p style={{ fontSize: 13, lineHeight: 1.6, color: "#e5e5e5" }}>
                    {activeStory.slides[slideIdx]?.caption || activeStory.summary}
                  </p>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                        disabled={slideIdx === 0}
                        style={{
                          border: "1px solid rgba(255,255,255,0.3)",
                          padding: "6px 10px",
                          color: "#fff",
                          fontSize: 11,
                        }}
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSlideIdx((i) => Math.min(Math.max(0, activeStory.slides.length - 1), i + 1))
                        }
                        disabled={slideIdx >= activeStory.slides.length - 1}
                        style={{
                          border: "1px solid rgba(255,255,255,0.3)",
                          padding: "6px 10px",
                          color: "#fff",
                          fontSize: 11,
                        }}
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>

                    {activeStory.articleSlug && (
                      <Link
                        href={`/article/${activeStory.articleSlug}`}
                        className="gold-button"
                        style={{ minHeight: 34, padding: "6px 12px", fontSize: 11 }}
                        onClick={() => setActiveStory(null)}
                      >
                        Read Full Story
                      </Link>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
