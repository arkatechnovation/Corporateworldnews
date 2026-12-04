"use client";

import Link from "next/link";
import { ContentPreview } from "@/components/admin/content-preview";
import { useEffect, useState } from "react";
import { Eye, ExternalLink, Pin, Plus, Radio, Send } from "lucide-react";

type LiveBlogItem = {
  id: number;
  slug: string;
  title: string;
  summary: string;
  status: string;
  startedAt: string;
};

type LiveEntryItem = {
  id: number;
  liveBlogId: number;
  title: string;
  bodyText: string;
  isPinned: boolean;
  publishedAt: string;
  authorName: string;
};

export default function AdminLivePage() {
  const [blogs, setBlogs] = useState<LiveBlogItem[]>([]);
  const [entries, setEntries] = useState<LiveEntryItem[]>([]);
  const [authors, setAuthors] = useState<Array<{ id: number; name: string }>>([]);
  const [selectedBlogId, setSelectedBlogId] = useState<number>(0);

  const [entryTitle, setEntryTitle] = useState("");
  const [entryBody, setEntryBody] = useState("");
  const [entryAuthorId, setEntryAuthorId] = useState<number>(0);
  const [isPinned, setIsPinned] = useState(false);

  const [newBlogTitle, setNewBlogTitle] = useState("");
  const [newBlogSummary, setNewBlogSummary] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<"blog" | "entry" | null>(null);

  async function load() {
    const res = await fetch("/api/admin/live", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setBlogs(data.blogs || []);
      setEntries(data.entries || []);
      setAuthors(data.authors || []);
      if (!selectedBlogId && data.blogs?.[0]) setSelectedBlogId(data.blogs[0].id);
      if (!entryAuthorId && data.authors?.[0]) setEntryAuthorId(data.authors[0].id);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/live", { cache: "no-store" });
      if (res.ok && active) {
        const data = await res.json();
        setBlogs(data.blogs || []);
        setEntries(data.entries || []);
        setAuthors(data.authors || []);
        if (data.blogs?.[0]) setSelectedBlogId(data.blogs[0].id);
        if (data.authors?.[0]) setEntryAuthorId(data.authors[0].id);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function pushEntry(e?: React.FormEvent) {
    e?.preventDefault();
    if (!selectedBlogId || !entryTitle.trim() || !entryBody.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "entry",
          liveBlogId: selectedBlogId,
          authorId: entryAuthorId,
          title: entryTitle,
          bodyText: entryBody,
          isPinned,
        }),
      });
      if (res.ok) {
        setEntryTitle("");
        setEntryBody("");
        setIsPinned(false);
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function createBlog(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "blog",
          title: newBlogTitle,
          summary: newBlogSummary,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setNewBlogTitle("");
        setNewBlogSummary("");
        setSelectedBlogId(data.blog.id);
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function updateBlogStatus(blogId: number, status: string) {
    await fetch("/api/admin/live", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blogId, status }),
    });
    await load();
  }

  const activeBlog = blogs.find((b) => b.id === selectedBlogId);
  const filteredEntries = entries.filter((e) => e.liveBlogId === selectedBlogId);

  return (
    <div>
      {preview && <ContentPreview title={preview === "blog" ? "Live Blog Preview" : "Live Update Preview"} onClose={() => setPreview(null)}>
        {preview === "blog" ? <article className="article-header"><span className="eyebrow">LIVE COVERAGE</span><h1>{newBlogTitle || "Untitled live blog"}</h1><p className="article-subtitle">{newBlogSummary}</p><p>Updates will appear here once you publish them.</p></article> : <article><span className="eyebrow">{activeBlog?.title}</span>{isPinned && <p className="status-pill">Pinned highlight</p>}<p>By {authors.find(author => author.id === entryAuthorId)?.name || "Corporate News"}</p><h2>{entryTitle || "Untitled update"}</h2><div className="article-body" style={{ whiteSpace: "pre-wrap" }}>{entryBody}</div></article>}
      </ContentPreview>}
      <div className="admin-header">
        <div>
          <span className="eyebrow">MINUTE-BY-MINUTE COVERAGE</span>
          <h1>Live Blogs</h1>
          <p>Push live updates on RBI policy, markets, earnings or breaking news (`⌘+Enter` posts immediately).</p>
        </div>
      </div>

      <div className="admin-live-layout">
        <div style={{ display: "grid", gap: 16 }}>
          <div className="admin-card">
            <h2>Live Events</h2>
            <div style={{ display: "grid", gap: 8 }}>
              {blogs.map((b) => (
                <div
                  key={b.id}
                  onClick={() => setSelectedBlogId(b.id)}
                  style={{
                    padding: 10,
                    border: "1px solid",
                    borderColor: b.id === selectedBlogId ? "var(--gold)" : "var(--line)",
                    background: b.id === selectedBlogId ? "var(--gold-light)" : "#fff",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, marginBottom: 4 }}>
                    <strong style={{ color: b.status === "live" ? "#b83232" : "#666" }}>
                      {b.status.toUpperCase()}
                    </strong>
                    <Link href={`/live/${b.slug}`} target="_blank" onClick={(e) => e.stopPropagation()}>
                      <ExternalLink size={12} />
                    </Link>
                  </div>
                  <strong style={{ fontSize: 13 }}>{b.title}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="admin-card">
            <h2>Start New Live Blog</h2>
            <form onSubmit={createBlog} style={{ display: "grid", gap: 8 }}>
              <input
                className="admin-input"
                required
                placeholder="Event title (e.g. RBI MPC Live)"
                value={newBlogTitle}
                onChange={(e) => setNewBlogTitle(e.target.value)}
              />
              <textarea
                className="admin-textarea"
                rows={2}
                required
                placeholder="Short event summary…"
                value={newBlogSummary}
                onChange={(e) => setNewBlogSummary(e.target.value)}
              />
              <button className="outline-button" type="button" onClick={() => setPreview("blog")}><Eye size={14} /> Preview Blog</button>
              <button className="outline-button" type="submit" disabled={busy}>
                <Plus size={14} /> Launch Live Blog
              </button>
            </form>
          </div>
        </div>

        <div style={{ display: "grid", gap: 16 }}>
          {activeBlog && (
            <div className="admin-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div>
                  <span className="eyebrow">ACTIVE STREAM</span>
                  <h2 style={{ margin: "4px 0 0" }}>{activeBlog.title}</h2>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  {["live", "paused", "ended"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={activeBlog.status === st ? "gold-button" : "outline-button"}
                      style={{ minHeight: 30, padding: "4px 10px", fontSize: 10, textTransform: "uppercase" }}
                      onClick={() => void updateBlogStatus(activeBlog.id, st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={pushEntry}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    void pushEntry();
                  }
                }}
                style={{ display: "grid", gap: 10, paddingTop: 8, borderTop: "1px solid var(--line)" }}
              >
                <div style={{ display: "grid", gridTemplateColumns: "1fr 180px", gap: 10 }}>
                  <input
                    className="admin-input"
                    required
                    placeholder="Update headline…"
                    value={entryTitle}
                    onChange={(e) => setEntryTitle(e.target.value)}
                  />
                  <select
                    className="admin-select"
                    value={entryAuthorId}
                    onChange={(e) => setEntryAuthorId(Number(e.target.value))}
                  >
                    {authors.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  className="admin-textarea"
                  rows={3}
                  required
                  placeholder="Write live update details… (Press ⌘+Enter to publish instantly)"
                  value={entryBody}
                  onChange={(e) => setEntryBody(e.target.value)}
                />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12 }}>
                    <input
                      type="checkbox"
                      checked={isPinned}
                      onChange={(e) => setIsPinned(e.target.checked)}
                    />
                    <Pin size={13} /> Pin to Key Highlights
                  </label>
                  <button className="outline-button" type="button" onClick={() => setPreview("entry")}><Eye size={14} /> Preview Update</button>
                  <button className="gold-button" type="submit" disabled={busy}>
                    <Send size={14} /> {busy ? "Posting…" : "Post Live Update"}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="admin-card">
            <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Radio size={16} color="#b83232" /> Live Stream Timeline ({filteredEntries.length})
            </h2>
            <div style={{ display: "grid", gap: 10 }}>
              {filteredEntries.map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    border: "1px solid var(--line)",
                    background: entry.isPinned ? "var(--gold-light)" : "#fff",
                    padding: 12,
                  }}
                >
                  <div style={{ fontSize: 10, color: "var(--gold-dark)", fontWeight: 600 }}>
                    {new Date(entry.publishedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} IST ·{" "}
                    {entry.authorName} {entry.isPinned ? "· PINNED HIGHLIGHT" : ""}
                  </div>
                  <strong style={{ display: "block", margin: "4px 0" }}>{entry.title}</strong>
                  <p style={{ fontSize: 12, color: "#555" }}>{entry.bodyText}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
