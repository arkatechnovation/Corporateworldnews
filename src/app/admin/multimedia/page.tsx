"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ExternalLink, Film, Headphones, Plus, Trash2 } from "lucide-react";

type VideoRow = {
  id: number;
  title: string;
  category: string;
  durationLabel: string;
  publishedAt: string;
};

type PodcastRow = {
  id: number;
  title: string;
  showName: string;
  episodeNumber: number;
  durationLabel: string;
};

async function fetchMultimedia(signal?: AbortSignal) {
  const res = await fetch("/api/admin/multimedia", { cache: "no-store", signal });
  return res.ok ? res.json() as Promise<{ stories: VideoRow[]; episodes: PodcastRow[] }> : null;
}

export default function AdminMultimediaPage() {
  const [tab, setTab] = useState<"video" | "podcast">("video");
  const [stories, setStories] = useState<VideoRow[]>([]);
  const [episodes, setEpisodes] = useState<PodcastRow[]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [videoForm, setVideoForm] = useState({
    title: "",
    summary: "",
    category: "Markets",
    posterUrl: "https://images.pexels.com/photos/31713110/pexels-photo-31713110.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=1200&w=720",
    videoUrl: "",
    durationLabel: "0:55",
  });

  const [podcastForm, setPodcastForm] = useState({
    title: "",
    showName: "Morning Market Brief",
    hostName: "Corporate News Desk",
    summary: "",
    audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
    coverUrl: "https://images.pexels.com/photos/6801648/pexels-photo-6801648.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=700",
    durationLabel: "07:00",
    episodeNumber: 143,
  });

  async function load() {
    const data = await fetchMultimedia();
    if (data) {
      setStories(data.stories || []);
      setEpisodes(data.episodes || []);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void fetchMultimedia(controller.signal).then(data => {
      if (data && !controller.signal.aborted) {
        setStories(data.stories || []);
        setEpisodes(data.episodes || []);
      }
    }).catch(() => undefined);
    return () => controller.abort();
  }, []);

  async function createVideo(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/multimedia", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "video",
        ...videoForm,
        slides: [{ headline: videoForm.title, caption: videoForm.summary }],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to publish Web Story.");
      return;
    }
    setVideoForm({ ...videoForm, title: "", summary: "", videoUrl: "" });
    setNotice("Published Web Story / Vertical Reel.");
    await load();
  }

  async function createPodcast(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/multimedia", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "podcast", ...podcastForm }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to publish podcast episode.");
      return;
    }
    setPodcastForm({ ...podcastForm, title: "", summary: "", episodeNumber: podcastForm.episodeNumber + 1 });
    setNotice("Published Podcast Briefing.");
    await load();
  }

  async function removeItem(kind: "video" | "podcast", id: number) {
    await fetch(`/api/admin/multimedia?kind=${kind}&id=${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div className="admin-header">
        <div>
          <span className="eyebrow">MULTIMEDIA DESK</span>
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
        <div style={{ display: "grid", gridTemplateColumns: "360px 1fr", gap: 20, alignItems: "start" }}>
          <form onSubmit={createVideo} className="admin-card" style={{ display: "grid", gap: 12 }}>
            <h2 style={{ margin: 0 }}>New Vertical Reel / Web Story</h2>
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
              Poster Image URL
              <input className="admin-input" required value={videoForm.posterUrl} onChange={(e) => setVideoForm({ ...videoForm, posterUrl: e.target.value })} />
            </label>
            <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
              MP4 Video URL (optional for slide stories)
              <input className="admin-input" value={videoForm.videoUrl} onChange={(e) => setVideoForm({ ...videoForm, videoUrl: e.target.value })} />
            </label>
            <button type="submit" className="gold-button" style={{ justifyContent: "center" }}>
              <Plus size={14} /> Publish Story
            </button>
          </form>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Duration</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {stories.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.title}</strong></td>
                    <td>{s.category}</td>
                    <td>{s.durationLabel}</td>
                    <td>
                      <button type="button" className="outline-button" style={{ padding: "4px 8px" }} onClick={() => void removeItem("video", s.id)}>
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "360px 1fr", gap: 20, alignItems: "start" }}>
          <form onSubmit={createPodcast} className="admin-card" style={{ display: "grid", gap: 12 }}>
            <h2 style={{ margin: 0 }}>New Audio Briefing / Podcast</h2>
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
              <Plus size={14} /> Publish Episode
            </button>
          </form>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Episode</th>
                  <th>Show</th>
                  <th>Duration</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {episodes.map((ep) => (
                  <tr key={ep.id}>
                    <td><strong>Ep. {ep.episodeNumber}: {ep.title}</strong></td>
                    <td>{ep.showName}</td>
                    <td>{ep.durationLabel}</td>
                    <td>
                      <button type="button" className="outline-button" style={{ padding: "4px 8px" }} onClick={() => void removeItem("podcast", ep.id)}>
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
