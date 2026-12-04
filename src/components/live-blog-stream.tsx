"use client";

import { useEffect, useState } from "react";
import { Pin, Radio, RefreshCw } from "lucide-react";
import type { PublicLiveBlog } from "@/lib/types";
import { formatIstClock, formatRelativeTimeClient } from "@/lib/utils";

export function LiveBlogStream({ initialBlog }: { initialBlog: PublicLiveBlog }) {
  const [blog, setBlog] = useState<PublicLiveBlog>(initialBlog);
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/live/${blog.slug}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.blog) setBlog(data.blog);
      }
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (blog.status !== "live") return;
    const timer = window.setInterval(() => {
      void refresh();
    }, 15000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blog.slug, blog.status]);

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "10px 14px",
          background: blog.status === "live" ? "#fff7f7" : "var(--surface)",
          border: "1px solid",
          borderColor: blog.status === "live" ? "#f0c8c8" : "var(--line)",
          marginBottom: 20,
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
          <Radio size={14} color={blog.status === "live" ? "#b83232" : "#666"} />
          <strong style={{ color: blog.status === "live" ? "#b83232" : "#444" }}>
            {blog.status === "live" ? "LIVE COVERAGE" : blog.status.toUpperCase()}
          </strong>
          <span style={{ color: "#777" }}>
            · Last updated {formatRelativeTimeClient(blog.updatedAtIso)} · {blog.entries.length} updates
          </span>
        </div>
        <button
          type="button"
          className="outline-button"
          style={{ padding: "5px 10px", fontSize: 11 }}
          onClick={() => void refresh()}
          disabled={refreshing}
        >
          <RefreshCw size={12} /> {refreshing ? "Refreshing…" : "Refresh now"}
        </button>
      </div>

      {blog.pinnedHighlights.length > 0 && (
        <div className="key-takeaways" style={{ marginBottom: 28 }}>
          <h3>Key Highlights</h3>
          <ul>
            {blog.pinnedHighlights.map((hl) => (
              <li key={hl.id}>
                <strong>{hl.time}:</strong> {hl.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="live-timeline">
        {blog.entries.map((entry) => (
          <article key={entry.id} className={`live-entry ${entry.isPinned ? "pinned" : ""}`}>
            <div className="live-entry-time">
              <span>{formatIstClock(entry.publishedAtIso)} IST</span>
              <span>·</span>
              <span>{entry.authorName}</span>
              {entry.isPinned && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                  <Pin size={11} /> KEY UPDATE
                </span>
              )}
            </div>
            <h3>{entry.title}</h3>
            <p>{entry.bodyText}</p>
            {entry.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={entry.imageUrl}
                alt={entry.title}
                style={{ width: "100%", maxHeight: 320, objectFit: "cover", marginTop: 12 }}
              />
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
