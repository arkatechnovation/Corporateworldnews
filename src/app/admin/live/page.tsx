"use client";

import Link from "next/link";
import { ContentPreview } from "@/components/admin/content-preview";
import { useEffect, useState } from "react";
import { AlertTriangle, Eye, ExternalLink, Pencil, Pin, Plus, Radio, Save, Send, Trash2 } from "lucide-react";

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
  authorId: number | null;
  title: string;
  bodyText: string;
  isPinned: boolean;
  publishedAt: string;
  authorName: string;
};

type DeleteTarget = {
  kind: "blog" | "entry";
  id: number;
  title: string;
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
  const [editingEntryId, setEditingEntryId] = useState<number | null>(null);

  const [newBlogTitle, setNewBlogTitle] = useState("");
  const [newBlogSummary, setNewBlogSummary] = useState("");
  const [editingBlogId, setEditingBlogId] = useState<number | null>(null);

  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [preview, setPreview] = useState<"blog" | "entry" | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [error, setError] = useState("");

  async function load(preferBlogId?: number) {
    const res = await fetch("/api/admin/live", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const nextBlogs: LiveBlogItem[] = data.blogs || [];
      setBlogs(nextBlogs);
      setEntries(data.entries || []);
      setAuthors(data.authors || []);
      if (preferBlogId !== undefined) {
        setSelectedBlogId(preferBlogId);
      } else if ((!selectedBlogId || !nextBlogs.some((b) => b.id === selectedBlogId)) && nextBlogs[0]) {
        setSelectedBlogId(nextBlogs[0].id);
      }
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
    setError("");
    try {
      const isEdit = editingEntryId !== null;
      const res = await fetch("/api/admin/live", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isEdit
            ? {
                kind: "entry",
                entryId: editingEntryId,
                authorId: entryAuthorId,
                title: entryTitle,
                bodyText: entryBody,
                isPinned,
              }
            : {
                kind: "entry",
                liveBlogId: selectedBlogId,
                authorId: entryAuthorId,
                title: entryTitle,
                bodyText: entryBody,
                isPinned,
              }
        ),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to save live update.");
        return;
      }
      setEditingEntryId(null);
      setEntryTitle("");
      setEntryBody("");
      setIsPinned(false);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function submitBlog(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const isEdit = editingBlogId !== null;
      const res = await fetch("/api/admin/live", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isEdit
            ? {
                blogId: editingBlogId,
                title: newBlogTitle,
                summary: newBlogSummary,
              }
            : {
                kind: "blog",
                title: newBlogTitle,
                summary: newBlogSummary,
              }
        ),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to save live blog.");
        return;
      }
      const data = await res.json();
      setEditingBlogId(null);
      setNewBlogTitle("");
      setNewBlogSummary("");
      if (!isEdit && data.blog?.id) {
        await load(data.blog.id);
      } else {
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

  function startEditBlog(b: LiveBlogItem) {
    setError("");
    setEditingBlogId(b.id);
    setNewBlogTitle(b.title);
    setNewBlogSummary(b.summary);
  }

  function startEditEntry(entry: LiveEntryItem) {
    setError("");
    setEditingEntryId(entry.id);
    setEntryTitle(entry.title);
    setEntryBody(entry.bodyText);
    setIsPinned(entry.isPinned);
    if (entry.authorId) setEntryAuthorId(entry.authorId);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/live?kind=${deleteTarget.kind}&id=${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to delete item.");
        return;
      }
      if (deleteTarget.kind === "blog" && editingBlogId === deleteTarget.id) {
        setEditingBlogId(null);
        setNewBlogTitle("");
        setNewBlogSummary("");
      }
      if (deleteTarget.kind === "entry" && editingEntryId === deleteTarget.id) {
        setEditingEntryId(null);
        setEntryTitle("");
        setEntryBody("");
        setIsPinned(false);
      }
      const wasSelectedBlog = deleteTarget.kind === "blog" && deleteTarget.id === selectedBlogId;
      setDeleteTarget(null);
      await load(wasSelectedBlog ? 0 : undefined);
    } finally {
      setDeleting(false);
    }
  }

  const activeBlog = blogs.find((b) => b.id === selectedBlogId);
  const filteredEntries = entries.filter((e) => e.liveBlogId === selectedBlogId);

  return (
    <div>
      {preview && (
        <ContentPreview title={preview === "blog" ? "Live Blog Preview" : "Live Update Preview"} onClose={() => setPreview(null)}>
          {preview === "blog" ? (
            <article className="article-header">
              <span className="eyebrow">LIVE COVERAGE</span>
              <h1>{newBlogTitle || "Untitled live blog"}</h1>
              <p className="article-subtitle">{newBlogSummary}</p>
              <p>Updates will appear here once you publish them.</p>
            </article>
          ) : (
            <article>
              <span className="eyebrow">{activeBlog?.title}</span>
              {isPinned && <p className="status-pill">Pinned highlight</p>}
              <p>By {authors.find((author) => author.id === entryAuthorId)?.name || "Corporate News"}</p>
              <h2>{entryTitle || "Untitled update"}</h2>
              <div className="article-body" style={{ whiteSpace: "pre-wrap" }}>{entryBody}</div>
            </article>
          )}
        </ContentPreview>
      )}

      <div className="admin-header">
        <div>
          <span className="eyebrow">MINUTE-BY-MINUTE COVERAGE</span>
          <h1>Live Blogs</h1>
          <p>Push live updates on RBI policy, markets, earnings or breaking news (`⌘+Enter` posts immediately).</p>
        </div>
      </div>

      {error && (
        <div className="admin-card" style={{ color: "#b91c1c", borderColor: "#b91c1c", marginBottom: 16 }}>
          {error}
        </div>
      )}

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
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10, marginBottom: 4 }}>
                    <strong style={{ color: b.status === "live" ? "#b83232" : "#666" }}>
                      {b.status.toUpperCase()}
                    </strong>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }} onClick={(e) => e.stopPropagation()}>
                      <Link href={`/live/${b.slug}`} target="_blank" title="Open live page">
                        <ExternalLink size={12} />
                      </Link>
                      <button
                        type="button"
                        className="outline-button"
                        title="Edit live blog"
                        style={{ padding: "2px 6px", minHeight: 0 }}
                        onClick={() => startEditBlog(b)}
                      >
                        <Pencil size={11} />
                      </button>
                      <button
                        type="button"
                        className="outline-button"
                        title="Delete live blog"
                        style={{ padding: "2px 6px", minHeight: 0, color: "#b91c1c" }}
                        onClick={() => setDeleteTarget({ kind: "blog", id: b.id, title: b.title })}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                  <strong style={{ fontSize: 13 }}>{b.title}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="admin-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <h2 style={{ margin: 0 }}>{editingBlogId !== null ? "Edit Live Blog" : "Start New Live Blog"}</h2>
              {editingBlogId !== null && (
                <button
                  type="button"
                  className="outline-button"
                  style={{ padding: "4px 8px", fontSize: 11 }}
                  onClick={() => {
                    setEditingBlogId(null);
                    setNewBlogTitle("");
                    setNewBlogSummary("");
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
            <form onSubmit={submitBlog} style={{ display: "grid", gap: 8 }}>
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
              <button className="outline-button" type="button" onClick={() => setPreview("blog")}>
                <Eye size={14} /> Preview Blog
              </button>
              <button className="outline-button" type="submit" disabled={busy}>
                {editingBlogId !== null ? <><Save size={14} /> Save Blog Changes</> : <><Plus size={14} /> Launch Live Blog</>}
              </button>
            </form>
          </div>
        </div>

        <div style={{ display: "grid", gap: 16 }}>
          {activeBlog && (
            <div className="admin-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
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
                {editingEntryId !== null && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, color: "var(--gold-dark)" }}>
                    <strong>Editing Live Update #{editingEntryId}</strong>
                    <button
                      type="button"
                      className="outline-button"
                      style={{ padding: "2px 8px", fontSize: 11 }}
                      onClick={() => {
                        setEditingEntryId(null);
                        setEntryTitle("");
                        setEntryBody("");
                        setIsPinned(false);
                      }}
                    >
                      Cancel Edit
                    </button>
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "var(--admin-columns, 1fr 180px)", gap: 10 }}>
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
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12 }}>
                    <input
                      type="checkbox"
                      checked={isPinned}
                      onChange={(e) => setIsPinned(e.target.checked)}
                    />
                    <Pin size={13} /> Pin to Key Highlights
                  </label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button className="outline-button" type="button" onClick={() => setPreview("entry")}>
                      <Eye size={14} /> Preview Update
                    </button>
                    <button className="gold-button" type="submit" disabled={busy}>
                      {editingEntryId !== null ? (
                        <><Save size={14} /> {busy ? "Saving…" : "Save Update"}</>
                      ) : (
                        <><Send size={14} /> {busy ? "Posting…" : "Post Live Update"}</>
                      )}
                    </button>
                  </div>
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
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <div style={{ fontSize: 10, color: "var(--gold-dark)", fontWeight: 600 }}>
                      {new Date(entry.publishedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} IST ·{" "}
                      {entry.authorName} {entry.isPinned ? "· PINNED HIGHLIGHT" : ""}
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="outline-button"
                        title="Edit update"
                        style={{ padding: "3px 7px", minHeight: 0 }}
                        onClick={() => startEditEntry(entry)}
                      >
                        <Pencil size={11} />
                      </button>
                      <button
                        type="button"
                        className="outline-button"
                        title="Delete update"
                        style={{ padding: "3px 7px", minHeight: 0, color: "#b91c1c" }}
                        onClick={() => setDeleteTarget({ kind: "entry", id: entry.id, title: entry.title })}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                  <strong style={{ display: "block", margin: "4px 0" }}>{entry.title}</strong>
                  <p style={{ fontSize: 12, color: "#555" }}>{entry.bodyText}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {deleteTarget && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirm Delete"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.65)",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="admin-card"
            style={{ maxWidth: 420, width: "100%", display: "grid", gap: 14 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#b91c1c" }}>
              <AlertTriangle size={18} />
              <strong>Confirm Deletion</strong>
            </div>
            <p style={{ margin: 0, fontSize: 14 }}>
              Are you sure you want to delete{" "}
              <strong>&ldquo;{deleteTarget.title}&rdquo;</strong>?
              {deleteTarget.kind === "blog" ? " All updates in this live blog will also be removed." : ""} This action cannot be undone.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                className="outline-button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="gold-button"
                disabled={deleting}
                style={{ background: "#b91c1c", borderColor: "#b91c1c", color: "#fff" }}
                onClick={() => void confirmDelete()}
              >
                {deleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
