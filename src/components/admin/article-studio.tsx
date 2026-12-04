"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Eye, ExternalLink, History, Lock, Save, Send, Sparkles } from "lucide-react";
import type { ArticleContentDoc, ArticleFormat, ArticleStatus, EditionScope } from "@/lib/types";
import { slugify } from "@/lib/utils";
import { ContentPreview } from "@/components/admin/content-preview";
import { ArticleBlockRenderer } from "@/components/article-blocks";
import { TiptapArticleEditor } from "@/components/admin/tiptap-editor";

type TaxonomyBundle = {
  authors: Array<{ id: number; name: string; slug: string }>;
  categories: Array<{ id: number; name: string; shortName: string; slug: string; topics: string[] }>;
  tags: Array<{ id: number; name: string; slug: string; tickerSymbol: string | null }>;
};

type RevisionItem = {
  id: number;
  editorName: string;
  title: string;
  changeSummary: string | null;
  createdAt: string;
};

type MediaOption = {
  id: number;
  url: string;
  altText: string;
  credit: string | null;
};

const EMPTY_DOC: ArticleContentDoc = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "" }] }],
};

export function ArticleStudio({ articleId }: { articleId?: number }) {
  const router = useRouter();
  const [tax, setTax] = useState<TaxonomyBundle>({ authors: [], categories: [], tags: [] });
  const [mediaList, setMediaList] = useState<MediaOption[]>([]);
  const [loading, setLoading] = useState(Boolean(articleId));
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState("");
  const [error, setError] = useState("");
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);
  const [otherLock, setOtherLock] = useState<string | null>(null);
  const [showRevisions, setShowRevisions] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const savedStatus = useRef<ArticleStatus>("draft");

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [summary, setSummary] = useState("");
  const [kicker, setKicker] = useState("");
  const [format, setFormat] = useState<ArticleFormat>("news");
  const [categoryId, setCategoryId] = useState<number>(0);
  const [topic, setTopic] = useState("Company News");
  const [authorId, setAuthorId] = useState<number>(0);
  const [edition, setEdition] = useState<EditionScope>("both");
  const [status, setStatus] = useState<ArticleStatus>("draft");
  const [scheduledFor, setScheduledFor] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<{
    provider: string;
    seoTitle: string;
    seoDescription: string;
    summary: string;
    keyTakeaways: string[];
    headlineVariants: string[];
  } | null>(null);
  const [imageUrl, setImageUrl] = useState(
    "https://images.pexels.com/photos/31713110/pexels-photo-31713110.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=900&w=1400"
  );
  const [imageAlt, setImageAlt] = useState("");
  const [imageCaption, setImageCaption] = useState("");
  const [imageCredit, setImageCredit] = useState("Photography: Pexels");
  const [isPremium, setIsPremium] = useState(false);
  const [isBreaking, setIsBreaking] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [correctionNote, setCorrectionNote] = useState("");
  const [takeawaysText, setTakeawaysText] = useState("");
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [contentBlocks, setContentBlocks] = useState<ArticleContentDoc>(EMPTY_DOC);

  const autosaveTimer = useRef<number | null>(null);
  const mounted = useRef(false);

  useEffect(() => {
    async function loadInitial() {
      const taxRes = await fetch("/api/admin/articles/options");
      if (taxRes.ok) {
        const td: TaxonomyBundle & { assets: MediaOption[] } = await taxRes.json();
        setMediaList(td.assets || []);
        setTax(td);
        if (!articleId) {
          if (td.categories[0]) {
            setCategoryId(td.categories[0].id);
            setTopic(td.categories[0].topics.find((t) => t !== "All") || "General");
          }
          if (td.authors[0]) setAuthorId(td.authors[0].id);
        }
      }

      if (articleId) {
        const artRes = await fetch(`/api/admin/articles/${articleId}`);
        if (artRes.ok) {
          const data = await artRes.json();
          const a = data.article;
          setTitle(a.title);
          setSlug(a.slug);
          setSlugTouched(true);
          setSummary(a.summary);
          setKicker(a.kicker || "");
          setFormat(a.format);
          setCategoryId(a.categoryId);
          setTopic(a.topic);
          setAuthorId(a.authorId);
          setEdition(a.edition);
          setStatus(a.status);
          setScheduledFor(a.scheduledFor ? new Date(a.scheduledFor).toISOString().slice(0, 16) : "");
          setSeoTitle(a.seoTitle || "");
          setSeoDescription(a.seoDescription || "");
          savedStatus.current = a.status;
          setImageUrl(a.imageUrl);
          setImageAlt(a.imageAlt);
          setImageCaption(a.imageCaption || "");
          setImageCredit(a.imageCredit || "");
          setIsPremium(a.isPremium);
          setIsBreaking(a.isBreaking);
          setIsFeatured(a.isFeatured);
          setCorrectionNote(a.correctionNote || "");
          setTakeawaysText((a.keyTakeaways || []).join("\n"));
          setSelectedTagIds(data.tagIds || []);
          setContentBlocks(a.contentBlocks || EMPTY_DOC);
          setRevisions(data.revisions || []);
          if (data.activeLock) setOtherLock(data.activeLock.staffName);
        }
        setLoading(false);
      }
      mounted.current = true;
    }
    void loadInitial();
  }, [articleId]);

  const buildPayload = useCallback(
    (overrides?: { status?: ArticleStatus; isAutosave?: boolean; bumpTimestamp?: boolean }) => ({
      title,
      slug: slug || slugify(title),
      summary,
      kicker: kicker || topic.toUpperCase(),
      format,
      categoryId,
      topic,
      authorId,
      edition,
      status: overrides?.status ?? status,
      scheduledFor: (overrides?.status ?? status) === "scheduled" && scheduledFor ? new Date(scheduledFor).toISOString() : null,
      seoTitle: seoTitle || null,
      seoDescription: seoDescription || null,
      imageUrl,
      imageAlt: imageAlt || title,
      imageCaption,
      imageCredit,
      isPremium,
      isBreaking,
      isFeatured,
      correctionNote: correctionNote || null,
      keyTakeaways: takeawaysText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
      tagIds: selectedTagIds,
      contentBlocks,
      isAutosave: overrides?.isAutosave ?? false,
      bumpTimestamp: overrides?.bumpTimestamp ?? false,
    }),
    [
      authorId,
      categoryId,
      contentBlocks,
      correctionNote,
      edition,
      format,
      imageAlt,
      imageCaption,
      imageCredit,
      imageUrl,
      isBreaking,
      isFeatured,
      isPremium,
      kicker,
      selectedTagIds,
      scheduledFor,
      seoDescription,
      seoTitle,
      slug,
      status,
      summary,
      takeawaysText,
      title,
      topic,
    ]
  );

  // 3-second debounced autosave when editing an existing draft
  useEffect(() => {
    if (!articleId || !mounted.current || status !== "draft" || savedStatus.current !== "draft" || !title.trim() || !summary.trim()) return;
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    autosaveTimer.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/articles/${articleId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildPayload({ isAutosave: true })),
        });
        if (res.ok) {
          setSaveNote(
            `Autosaved at ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`
          );
        }
      } catch {}
    }, 3500);
    async function runAiAssistant() {
    setAiLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/articles/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, summary, topic, contentBlocks }),
      });
      if (!res.ok) throw new Error("AI assistant request failed.");
      const data = await res.json();
      setAiResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate AI suggestions.");
    } finally {
      setAiLoading(false);
    }
  }

  return () => {
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    };
  }, [articleId, buildPayload, status, summary, title]);

  const handleSave = useCallback(
    async (targetStatus?: ArticleStatus, bumpTimestamp = false) => {
      setError("");
      setSaving(true);
      try {
        const payload = buildPayload({ status: targetStatus, bumpTimestamp });
        const res = await fetch(
          articleId ? `/api/admin/articles/${articleId}` : "/api/admin/articles",
          {
            method: articleId ? "PATCH" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to save article.");

        savedStatus.current = data.article.status;
        setStatus(data.article.status);
        setSlug(data.article.slug);
        setSaveNote(
          targetStatus === "published" ? "Published live to public site!" : "Saved cleanly."
        );

        if (!articleId) {
          router.push(`/admin/articles/${data.article.id}`);
        } else {
          const refreshRes = await fetch(`/api/admin/articles/${articleId}`);
          if (refreshRes.ok) {
            const refreshed = await refreshRes.json();
            setRevisions(refreshed.revisions || []);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Save failed.");
      } finally {
        setSaving(false);
      }
    },
    [articleId, buildPayload, router]
  );

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if (previewOpen) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSave();
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        void handleSave("published", true);
      }
    };
    window.addEventListener("keydown", onShortcut);
    async function runAiAssistant() {
    setAiLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/articles/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, summary, topic, contentBlocks }),
      });
      if (!res.ok) throw new Error("AI assistant request failed.");
      const data = await res.json();
      setAiResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate AI suggestions.");
    } finally {
      setAiLoading(false);
    }
  }

  return () => window.removeEventListener("keydown", onShortcut);
  }, [handleSave, previewOpen]);

  async function restoreRevision(revId: number) {
    if (!articleId) return;
    const res = await fetch(`/api/admin/articles/${articleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restoreRevisionId: revId }),
    });
    if (res.ok) {
      const data = await res.json();
      setTitle(data.article.title);
      setSummary(data.article.summary);
      setContentBlocks(data.article.contentBlocks);
      setSaveNote("Restored revision.");
      setShowRevisions(false);
    }
  }

  if (loading) return <div className="admin-card">Loading story studio…</div>;

  const activeCategory = tax.categories.find((c) => c.id === categoryId);

  async function runAiAssistant() {
    setAiLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/articles/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, summary, topic, contentBlocks }),
      });
      if (!res.ok) throw new Error("AI assistant request failed.");
      const data = await res.json();
      setAiResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate AI suggestions.");
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div>
      <div className="admin-header">
        <div>
          <Link href="/admin/articles" className="text-link" style={{ marginBottom: 8 }}>
            <ArrowLeft size={13} /> Back to articles
          </Link>
          <h1>{articleId ? "Edit Story" : "New Story Studio"}</h1>
          <p>
            Shortcuts: <code>⌘S</code> save · <code>⌘⇧P</code> publish live ·{" "}
            {saveNote && <strong style={{ color: "var(--gold-dark)" }}>{saveNote}</strong>}
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="outline-button" onClick={() => setPreviewOpen(true)}><Eye size={14} /> Preview Article</button>
          {articleId && (
            <>
              <button
                type="button"
                className="outline-button"
                onClick={() => setShowRevisions((v) => !v)}
              >
                <History size={14} /> Revisions ({revisions.length})
              </button>
              {status === "published" && (
                <Link
                  href={`/article/${slug}`}
                  target="_blank"
                  className="outline-button"
                >
                  View Live <ExternalLink size={13} />
                </Link>
              )}
            </>
          )}
          <button
            type="button"
            className="outline-button"
            disabled={saving}
            onClick={() => handleSave("draft")}
          >
            <Save size={14} /> Save Draft
          </button>
          <button
            type="button"
            className="gold-button"
            disabled={saving}
            onClick={() => handleSave("published", status === "published")}
          >
            <Send size={14} /> {status === "published" ? "Update & Bump Live" : "Publish Live"}
          </button>
        </div>
      </div>

      {previewOpen && <ContentPreview title="Article Preview" onClose={() => setPreviewOpen(false)}>
        <article>
          <header className="article-header"><span className="eyebrow">{activeCategory?.name || "News"}{isPremium ? " ? Premium" : ""}</span><h1>{title || "Untitled article"}</h1><p className="article-subtitle">{summary}</p><p>By {tax.authors.find(author => author.id === authorId)?.name || "Corporate News"}</p></header>
          {imageUrl && <figure className="article-cover">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt={imageAlt || title} />
            <figcaption>{imageCaption} {imageCredit}</figcaption>
          </figure>}
          <ArticleBlockRenderer doc={contentBlocks} keyTakeaways={takeawaysText.split("\n").map(line => line.trim()).filter(Boolean)} />
          {correctionNote && <p className="correction-box">Correction: {correctionNote}</p>}
        </article>
      </ContentPreview>}

      {otherLock && (
        <div className="correction-box" style={{ marginBottom: 16 }}>
          <Lock size={15} />
          <span>
            <strong>Active editor notice:</strong> {otherLock} also opened this story recently. Coordinate before overwriting.
          </span>
        </div>
      )}

      {error && (
        <div className="admin-card" style={{ borderColor: "#c14e4e", color: "#a33939" }}>
          {error}
        </div>
      )}

      {showRevisions && revisions.length > 0 && (
        <div className="admin-card">
          <h2>Revision History</h2>
          <div style={{ display: "grid", gap: 8 }}>
            {revisions.map((r) => (
              <div
                key={r.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "8px 0",
                  borderBottom: "1px solid var(--line)",
                  fontSize: 12,
                }}
              >
                <div>
                  <strong>{r.title}</strong>
                  <div style={{ color: "#777", fontSize: 11 }}>
                    {r.editorName} · {r.changeSummary} ·{" "}
                    {new Date(r.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                  </div>
                </div>
                <button
                  type="button"
                  className="outline-button"
                  style={{ padding: "4px 10px", fontSize: 11 }}
                  onClick={() => restoreRevision(r.id)}
                >
                  Restore
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="studio-grid">
        <div style={{ display: "grid", gap: 16 }}>
          <div className="admin-card" style={{ display: "grid", gap: 12 }}>
            <label style={{ fontSize: 12, fontWeight: 500, display: "grid", gap: 5 }}>
              Headline
              <input
                className="admin-input"
                style={{ fontSize: 20, fontFamily: "var(--heading)", fontWeight: 500 }}
                placeholder="Write a sharp, Mint/Hindu-caliber headline…"
                value={title}
                onChange={(e) => {
                  const val = e.target.value;
                  setTitle(val);
                  if (!slugTouched) setSlug(slugify(val));
                }}
              />
            </label>

            <label style={{ fontSize: 12, fontWeight: 500, display: "grid", gap: 5 }}>
              URL Slug (changing a published slug creates an automatic 301 redirect)
              <input
                className="admin-input"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
              />
            </label>

            <label style={{ fontSize: 12, fontWeight: 500, display: "grid", gap: 5 }}>
              Dek / Summary
              <textarea
                className="admin-textarea"
                rows={3}
                placeholder="Two-sentence summary clarifying why this story matters…"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
            </label>
          </div>

          <div className="admin-card">
            <h2 style={{ marginBottom: 10 }}>Article Body</h2>
            <TiptapArticleEditor doc={contentBlocks} onChange={setContentBlocks} />
          </div>

          <div className="admin-card" style={{ display: "grid", gap: 12 }}>
            <label style={{ fontSize: 12, fontWeight: 500, display: "grid", gap: 5 }}>
              Key Takeaways (one bullet per line)
              <textarea
                className="admin-textarea"
                rows={4}
                placeholder="Bullet 1&#10;Bullet 2&#10;Bullet 3"
                value={takeawaysText}
                onChange={(e) => setTakeawaysText(e.target.value)}
              />
            </label>

            <label style={{ fontSize: 12, fontWeight: 500, display: "grid", gap: 5 }}>
              Correction / Editorial Update Note (optional, displayed publicly at top of story)
              <input
                className="admin-input"
                placeholder="e.g., Updated at 2:15 PM IST with company clarification."
                value={correctionNote}
                onChange={(e) => setCorrectionNote(e.target.value)}
              />
            </label>
          </div>
        </div>

        <aside style={{ display: "grid", gap: 16 }}>
          <div className="admin-card" style={{ display: "grid", gap: 12 }}>
            <h2 style={{ margin: 0 }}>Publishing Controls</h2>

            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Status
              <select
                className="admin-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as ArticleStatus)}
              >
                <option value="draft">Draft</option>
                <option value="in_review">In Review</option>
                <option value="scheduled">Scheduled</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </label>

            {status === "scheduled" && (
              <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
                Publish At (Scheduled Time)
                <input
                  type="datetime-local"
                  className="admin-input"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                />
              </label>
            )}

            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Category
              <select
                className="admin-select"
                value={categoryId}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setCategoryId(id);
                  const found = tax.categories.find((c) => c.id === id);
                  const firstTopic = found?.topics.find((t) => t !== "All");
                  if (firstTopic) setTopic(firstTopic);
                }}
              >
                {tax.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Topic / Sub-section
              <input
                className="admin-input"
                list="topic-suggestions"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
              <datalist id="topic-suggestions">
                {activeCategory?.topics
                  .filter((t) => t !== "All")
                  .map((t) => (
                    <option key={t} value={t} />
                  ))}
              </datalist>
            </label>

            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Story Format
              <select
                className="admin-select"
                value={format}
                onChange={(e) => setFormat(e.target.value as ArticleFormat)}
              >
                <option value="news">News</option>
                <option value="analysis">Analysis</option>
                <option value="explainer">Explainer</option>
                <option value="interview">Interview</option>
                <option value="opinion">Opinion</option>
                <option value="brief">Brief</option>
              </select>
            </label>

            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Author / Byline
              <select
                className="admin-select"
                value={authorId}
                onChange={(e) => setAuthorId(Number(e.target.value))}
              >
                {tax.authors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Edition Scope
              <select
                className="admin-select"
                value={edition}
                onChange={(e) => setEdition(e.target.value as EditionScope)}
              >
                <option value="both">India & Global</option>
                <option value="india">India Edition</option>
                <option value="global">Global Edition</option>
              </select>
            </label>

            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Kicker / Eyebrow
              <input
                className="admin-input"
                placeholder="e.g. THE BIG PICTURE"
                value={kicker}
                onChange={(e) => setKicker(e.target.value)}
              />
            </label>

            <div style={{ display: "grid", gap: 8, paddingTop: 6 }}>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12 }}>
                <input
                  type="checkbox"
                  checked={isPremium}
                  onChange={(e) => setIsPremium(e.target.checked)}
                />
                <Sparkles size={13} color="#946b2d" /> Premium (Paywall Gated)
              </label>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12 }}>
                <input
                  type="checkbox"
                  checked={isBreaking}
                  onChange={(e) => setIsBreaking(e.target.checked)}
                />
                Mark as Breaking Story
              </label>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12 }}>
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                Feature Eligible
              </label>
            </div>
          </div>

          <div className="admin-card" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
                <Sparkles size={15} color="#946b2d" /> AI Editorial Assistant
              </h2>
              <button
                type="button"
                className="outline-button"
                style={{ fontSize: 11, padding: "4px 10px" }}
                disabled={aiLoading}
                onClick={() => void runAiAssistant()}
              >
                {aiLoading ? "Generating…" : "Suggest"}
              </button>
            </div>

            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              SEO Title
              <input
                className="admin-input"
                placeholder="Search engine title (<= 65 chars)"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
              />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              SEO Meta Description
              <textarea
                className="admin-textarea"
                rows={2}
                placeholder="Meta description (<= 155 chars)"
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
              />
            </label>

            {aiResult && (
              <div style={{ display: "grid", gap: 8, paddingTop: 6, borderTop: "1px solid var(--line)", fontSize: 11 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ color: "var(--muted)" }}>A/B Headline Variants</span>
                  <button
                    type="button"
                    className="outline-button"
                    style={{ fontSize: 10, padding: "2px 8px" }}
                    onClick={() => {
                      setSeoTitle(aiResult.seoTitle);
                      setSeoDescription(aiResult.seoDescription);
                      if (aiResult.summary) setSummary(aiResult.summary);
                      if (aiResult.keyTakeaways?.length) setTakeawaysText(aiResult.keyTakeaways.join("\n"));
                    }}
                  >
                    Apply All
                  </button>
                </div>
                {aiResult.headlineVariants?.map((variant, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setTitle(variant);
                      if (!slugTouched) setSlug(slugify(variant));
                    }}
                    style={{
                      textAlign: "left",
                      padding: "6px 8px",
                      border: "1px solid var(--line)",
                      background: "var(--bg-elevated, #faf9f7)",
                      cursor: "pointer",
                      fontSize: 11,
                    }}
                  >
                    Use: <strong>{variant}</strong>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="admin-card" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0 }}>Cover Media</h2>
            {imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt={imageAlt || "Preview"}
                style={{ width: "100%", height: 150, objectFit: "cover", border: "1px solid var(--line)" }}
              />
            )}
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Pick from Library
              <select
                className="admin-select"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              >
                {mediaList.map((m) => (
                  <option key={m.id} value={m.url}>
                    {m.altText || m.url}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Image URL
              <input
                className="admin-input"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Alt Text
              <input
                className="admin-input"
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
              />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Credit
              <input
                className="admin-input"
                value={imageCredit}
                onChange={(e) => setImageCredit(e.target.value)}
              />
            </label>
          </div>

          <div className="admin-card" style={{ display: "grid", gap: 8 }}>
            <h2 style={{ margin: 0 }}>Companies & Topic Tags</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {tax.tags.map((t) => {
                const active = selectedTagIds.includes(t.id);
                async function runAiAssistant() {
    setAiLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/articles/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, summary, topic, contentBlocks }),
      });
      if (!res.ok) throw new Error("AI assistant request failed.");
      const data = await res.json();
      setAiResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate AI suggestions.");
    } finally {
      setAiLoading(false);
    }
  }

  return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      setSelectedTagIds((prev) =>
                        active ? prev.filter((x) => x !== t.id) : [...prev, t.id]
                      )
                    }
                    style={{
                      fontSize: 11,
                      padding: "4px 8px",
                      border: "1px solid",
                      borderColor: active ? "var(--gold)" : "var(--line)",
                      background: active ? "var(--gold-light)" : "#fff",
                      color: active ? "var(--gold-dark)" : "#555",
                    }}
                  >
                    {t.tickerSymbol ? `${t.name} (${t.tickerSymbol})` : t.name}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
