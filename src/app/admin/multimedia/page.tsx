"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, Eye, ExternalLink, Film, Headphones, Pencil, Plus, Save, Trash2, X } from "lucide-react";

type VideoRow = {
  id: number;
  slug: string;
  title: string;
  summary: string;
  category: string;
  posterUrl: string;
  videoUrl: string | null;
  durationLabel: string;
  publishedAt: string;
};

type PodcastRow = {
  id: number;
  slug: string;
  title: string;
  showName: string;
  hostName: string;
  summary: string;
  audioUrl: string;
  coverUrl: string;
  episodeNumber: number;
  durationLabel: string;
};

type PreviewItem =
  | { kind: "video"; item: VideoRow }
  | { kind: "podcast"; item: PodcastRow };

type DeleteConfirmItem = {
  kind: "video" | "podcast";
  id: number;
  title: string;
};

const DEFAULT_VIDEO_FORM = {
  title: "",
  summary: "",
  category: "Markets",
  posterUrl: "https://images.pexels.com/photos/31713110/pexels-photo-31713110.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=1200&w=720",
  videoUrl: "",
  durationLabel: "0:55",
};

const DEFAULT_PODCAST_FORM = {
  title: "",
  showName: "Morning Market Brief",
  hostName: "Corporate News Desk",
  summary: "",
  audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
  coverUrl: "https://images.pexels.com/photos/6801648/pexels-photo-6801648.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=700",
  durationLabel: "07:00",
  episodeNumber: 143,
};

async function fetchMultimedia(signal?: AbortSignal) {
  const res = await fetch("/api/admin/multimedia", { cache: "no-store", signal });
  return res.ok ? (res.json() as Promise<{ stories: VideoRow[]; episodes: PodcastRow[] }>) : null;
}

function getYoutubeEmbedUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes("youtube.com")) {
      const id = u.searchParams.get("v");
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (u.hostname === "youtu.be") {
      const id = u.pathname.replace(/^\//, "");
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

export default function AdminMultimediaPage() {
  const [tab, setTab] = useState<"video" | "podcast">("video");
  const [stories, setStories] = useState<VideoRow[]>([]);
  const [episodes, setEpisodes] = useState<PodcastRow[]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [editingVideoId, setEditingVideoId] = useState<number | null>(null);
  const [editingPodcastId, setEditingPodcastId] = useState<number | null>(null);
  const [previewItem, setPreviewItem] = useState<PreviewItem | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [videoForm, setVideoForm] = useState(DEFAULT_VIDEO_FORM);
  const [podcastForm, setPodcastForm] = useState(DEFAULT_PODCAST_FORM);

  async function load() {
    const data = await fetchMultimedia();
    if (data) {
      setStories(data.stories || []);
      setEpisodes(data.episodes || []);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void fetchMultimedia(controller.signal)
      .then((data) => {
        if (data && !controller.signal.aborted) {
          setStories(data.stories || []);
          setEpisodes(data.episodes || []);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  async function submitVideo(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const isEditing = editingVideoId !== null;
    const res = await fetch("/api/admin/multimedia", {
      method: isEditing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "video",
        ...(isEditing ? { id: editingVideoId } : {}),
        ...videoForm,
        slides: [{ headline: videoForm.title, caption: videoForm.summary }],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to save Web Story.");
      return;
    }
    setEditingVideoId(null);
    setVideoForm(DEFAULT_VIDEO_FORM);
    setNotice(isEditing ? "Updated Web Story / Vertical Reel." : "Published Web Story / Vertical Reel.");
    await load();
  }

  async function submitPodcast(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const isEditing = editingPodcastId !== null;
    const res = await fetch("/api/admin/multimedia", {
      method: isEditing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "podcast",
        ...(isEditing ? { id: editingPodcastId } : {}),
        ...podcastForm,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to save podcast episode.");
      return;
    }
    setEditingPodcastId(null);
    setPodcastForm({
      ...DEFAULT_PODCAST_FORM,
      episodeNumber: isEditing ? DEFAULT_PODCAST_FORM.episodeNumber : podcastForm.episodeNumber + 1,
    });
    setNotice(isEditing ? "Updated Podcast Briefing." : "Published Podcast Briefing.");
    await load();
  }

  function startEditVideo(s: VideoRow) {
    setError("");
    setNotice("");
    setEditingVideoId(s.id);
    setVideoForm({
      title: s.title,
      summary: s.summary,
      category: s.category,
      posterUrl: s.posterUrl,
      videoUrl: s.videoUrl || "",
      durationLabel: s.durationLabel || "0:55",
    });
  }

  function startEditPodcast(ep: PodcastRow) {
    setError("");
    setNotice("");
    setEditingPodcastId(ep.id);
    setPodcastForm({
      title: ep.title,
      showName: ep.showName,
      hostName: ep.hostName,
      summary: ep.summary,
      audioUrl: ep.audioUrl,
      coverUrl: ep.coverUrl,
      durationLabel: ep.durationLabel || "07:00",
      episodeNumber: ep.episodeNumber,
    });
  }

  async function confirmDelete() {
    if (!deleteConfirm) return;
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/multimedia?kind=${deleteConfirm.kind}&id=${deleteConfirm.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to delete item.");
        return;
      }
      if (deleteConfirm.kind === "video" && editingVideoId === deleteConfirm.id) {
        setEditingVideoId(null);
        setVideoForm(DEFAULT_VIDEO_FORM);
      }
      if (deleteConfirm.kind === "podcast" && editingPodcastId === deleteConfirm.id) {
        setEditingPodcastId(null);
        setPodcastForm(DEFAULT_PODCAST_FORM);
      }
      setNotice(`Deleted "${deleteConfirm.title}".`);
      setDeleteConfirm(null);
      await load();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1>Video Stories &amp; Podcasts</h1>
          <p>Publish vertical Web Stories / Video Reels and daily Morning Market Briefings.</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <Link href="/stories" target="_blank" className="outline-button" style={{ fontSize: 12 }}>
            <Film size={14} /> View /stories <ExternalLink size={12} />
          </Link>
          <Link href="/podcasts" target="_blank" className="outline-button" style={{ fontSize: 12 }}>
            <Headphones size={14} /> View /podcasts <ExternalLink size={12} />
          </Link>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <button
          type="button"
          className={tab === "video" ? "gold-button" : "outline-button"}
          onClick={() => setTab("video")}
        >
          <Film size={14} /> Video News &amp; Web Stories
        </button>
        <button
          type="button"
          className={tab === "podcast" ? "gold-button" : "outline-button"}
          onClick={() => setTab("podcast")}
        >
          <Headphones size={14} /> Podcasts &amp; Audio Briefings
        </button>
      </div>

      {error && <div className="admin-card" style={{ color: "#b91c1c", borderColor: "#b91c1c" }}>{error}</div>}
      {notice && <div className="admin-card" style={{ color: "var(--gold-dark)", borderColor: "var(--gold)" }}>{notice}</div>}

      {tab === "video" ? (
        <div style={{ display: "grid", gridTemplateColumns: "var(--admin-columns, 360px 1fr)", gap: 20, alignItems: "start" }}>
          <form onSubmit={submitVideo} className="admin-card" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0 }}>
                {editingVideoId !== null ? "Edit Video Story" : "New Vertical Reel / Web Story"}
              </h2>
              {editingVideoId !== null && (
                <button
                  type="button"
                  className="outline-button"
                  style={{ padding: "4px 8px", fontSize: 11 }}
                  onClick={() => {
                    setEditingVideoId(null);
                    setVideoForm(DEFAULT_VIDEO_FORM);
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Title
              <input className="admin-input" required value={videoForm.title} onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })} />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Summary / Caption
              <textarea className="admin-textarea" rows={3} required value={videoForm.summary} onChange={(e) => setVideoForm({ ...videoForm, summary: e.target.value })} />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Category
              <input className="admin-input" value={videoForm.category} onChange={(e) => setVideoForm({ ...videoForm, category: e.target.value })} />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Duration
              <input className="admin-input" value={videoForm.durationLabel} onChange={(e) => setVideoForm({ ...videoForm, durationLabel: e.target.value })} />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Poster Image URL
              <input className="admin-input" required value={videoForm.posterUrl} onChange={(e) => setVideoForm({ ...videoForm, posterUrl: e.target.value })} />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Video URL (MP4 or YouTube, optional for slide stories)
              <input className="admin-input" value={videoForm.videoUrl} onChange={(e) => setVideoForm({ ...videoForm, videoUrl: e.target.value })} />
            </label>
            <button type="submit" className="gold-button" style={{ justifyContent: "center" }}>
              {editingVideoId !== null ? <><Save size={14} /> Save Changes</> : <><Plus size={14} /> Publish Story</>}
            </button>
          </form>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Duration</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {stories.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.title}</strong></td>
                    <td>{s.category}</td>
                    <td>{s.durationLabel}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="outline-button"
                          title="Preview"
                          style={{ padding: "4px 8px" }}
                          onClick={() => setPreviewItem({ kind: "video", item: s })}
                        >
                          <Eye size={12} />
                        </button>
                        <button
                          type="button"
                          className="outline-button"
                          title="Edit"
                          style={{ padding: "4px 8px" }}
                          onClick={() => startEditVideo(s)}
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          className="outline-button"
                          title="Delete"
                          style={{ padding: "4px 8px", color: "#b91c1c" }}
                          onClick={() => setDeleteConfirm({ kind: "video", id: s.id, title: s.title })}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "var(--admin-columns, 360px 1fr)", gap: 20, alignItems: "start" }}>
          <form onSubmit={submitPodcast} className="admin-card" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0 }}>
                {editingPodcastId !== null ? "Edit Podcast Episode" : "New Audio Briefing / Podcast"}
              </h2>
              {editingPodcastId !== null && (
                <button
                  type="button"
                  className="outline-button"
                  style={{ padding: "4px 8px", fontSize: 11 }}
                  onClick={() => {
                    setEditingPodcastId(null);
                    setPodcastForm(DEFAULT_PODCAST_FORM);
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Episode Title
              <input className="admin-input" required value={podcastForm.title} onChange={(e) => setPodcastForm({ ...podcastForm, title: e.target.value })} />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Show Name
              <input className="admin-input" required value={podcastForm.showName} onChange={(e) => setPodcastForm({ ...podcastForm, showName: e.target.value })} />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Host Name
              <input className="admin-input" required value={podcastForm.hostName} onChange={(e) => setPodcastForm({ ...podcastForm, hostName: e.target.value })} />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Episode Number
              <input
                type="number"
                min={1}
                className="admin-input"
                required
                value={podcastForm.episodeNumber}
                onChange={(e) => setPodcastForm({ ...podcastForm, episodeNumber: Number(e.target.value) || 1 })}
              />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Duration
              <input className="admin-input" value={podcastForm.durationLabel} onChange={(e) => setPodcastForm({ ...podcastForm, durationLabel: e.target.value })} />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Summary
              <textarea className="admin-textarea" rows={3} required value={podcastForm.summary} onChange={(e) => setPodcastForm({ ...podcastForm, summary: e.target.value })} />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Audio MP3 URL
              <input className="admin-input" required value={podcastForm.audioUrl} onChange={(e) => setPodcastForm({ ...podcastForm, audioUrl: e.target.value })} />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              Cover Art URL
              <input className="admin-input" required value={podcastForm.coverUrl} onChange={(e) => setPodcastForm({ ...podcastForm, coverUrl: e.target.value })} />
            </label>
            <button type="submit" className="gold-button" style={{ justifyContent: "center" }}>
              {editingPodcastId !== null ? <><Save size={14} /> Save Changes</> : <><Plus size={14} /> Publish Episode</>}
            </button>
          </form>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Episode</th>
                  <th>Show</th>
                  <th>Duration</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {episodes.map((ep) => (
                  <tr key={ep.id}>
                    <td><strong>Ep. {ep.episodeNumber}: {ep.title}</strong></td>
                    <td>{ep.showName}</td>
                    <td>{ep.durationLabel}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="outline-button"
                          title="Preview"
                          style={{ padding: "4px 8px" }}
                          onClick={() => setPreviewItem({ kind: "podcast", item: ep })}
                        >
                          <Eye size={12} />
                        </button>
                        <button
                          type="button"
                          className="outline-button"
                          title="Edit"
                          style={{ padding: "4px 8px" }}
                          onClick={() => startEditPodcast(ep)}
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          className="outline-button"
                          title="Delete"
                          style={{ padding: "4px 8px", color: "#b91c1c" }}
                          onClick={() => setDeleteConfirm({ kind: "podcast", id: ep.id, title: ep.title })}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Multimedia Preview"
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
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="admin-card"
            style={{ maxWidth: 560, width: "100%", maxHeight: "90vh", overflowY: "auto", display: "grid", gap: 14 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>{previewItem.kind === "video" ? "Video Story Preview" : "Podcast Episode Preview"}</strong>
              <button type="button" className="outline-button" style={{ padding: "4px 8px" }} onClick={() => setPreviewItem(null)}>
                <X size={14} />
              </button>
            </div>

            {previewItem.kind === "video" ? (
              <>
                {(() => {
                  const yt = getYoutubeEmbedUrl(previewItem.item.videoUrl);
                  if (yt) {
                    return (
                      <iframe
                        src={yt}
                        title={previewItem.item.title}
                        style={{ width: "100%", aspectRatio: "16/9", border: 0 }}
                        allowFullScreen
                      />
                    );
                  }
                  if (previewItem.item.videoUrl) {
                    return (
                      <video
                        src={previewItem.item.videoUrl}
                        poster={previewItem.item.posterUrl}
                        controls
                        style={{ width: "100%", maxHeight: 340, background: "#000" }}
                      />
                    );
                  }
                  return (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={previewItem.item.posterUrl}
                      alt={previewItem.item.title}
                      style={{ width: "100%", maxHeight: 340, objectFit: "cover" }}
                    />
                  );
                })()}
                <div style={{ fontSize: 12, opacity: 0.75 }}>
                  {previewItem.item.category} · {previewItem.item.durationLabel}
                </div>
                <h3 style={{ margin: 0 }}>{previewItem.item.title}</h3>
                <p style={{ margin: 0, fontSize: 14 }}>{previewItem.item.summary}</p>
                <Link href="/stories" target="_blank" className="gold-button" style={{ justifyContent: "center" }}>
                  Open Public /stories Page <ExternalLink size={13} />
                </Link>
              </>
            ) : (
              <>
                <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewItem.item.coverUrl}
                    alt={previewItem.item.title}
                    style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 4 }}
                  />
                  <div>
                    <div style={{ fontSize: 12, opacity: 0.75 }}>
                      {previewItem.item.showName} · Ep. {previewItem.item.episodeNumber} · {previewItem.item.durationLabel}
                    </div>
                    <h3 style={{ margin: "4px 0" }}>{previewItem.item.title}</h3>
                    <div style={{ fontSize: 12 }}>Host: {previewItem.item.hostName}</div>
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: 14 }}>{previewItem.item.summary}</p>
                <audio src={previewItem.item.audioUrl} controls style={{ width: "100%" }} />
                <Link href="/podcasts" target="_blank" className="gold-button" style={{ justifyContent: "center" }}>
                  Open Public /podcasts Page <ExternalLink size={13} />
                </Link>
              </>
            )}
          </div>
        </div>
      )}

      {deleteConfirm && (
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
          onClick={() => !deleting && setDeleteConfirm(null)}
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
              <strong>&ldquo;{deleteConfirm.title}&rdquo;</strong>? This action cannot be undone.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                className="outline-button"
                disabled={deleting}
                onClick={() => setDeleteConfirm(null)}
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
