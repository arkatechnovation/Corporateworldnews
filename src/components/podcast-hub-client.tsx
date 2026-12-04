"use client";

import { useEffect, useRef, useState } from "react";
import { Headphones, Pause, Play, Volume2 } from "lucide-react";
import type { PodcastEpisodeItem } from "@/lib/multimedia";

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function PodcastHubClient({ episodes }: { episodes: PodcastEpisodeItem[] }) {
  const [selectedShow, setSelectedShow] = useState("All");
  const [activeEp, setActiveEp] = useState<PodcastEpisodeItem>(episodes[0]);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(episodes[0]?.durationSeconds || 420);
  const [speed, setSpeed] = useState(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const shows = ["All", ...Array.from(new Set(episodes.map((e) => e.showName)))];
  const filtered = selectedShow === "All" ? episodes : episodes.filter((e) => e.showName === selectedShow);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
  }, [speed]);

  function selectEpisode(ep: PodcastEpisodeItem) {
    setActiveEp(ep);
    setCurrentTime(0);
    setDuration(ep.durationSeconds || 420);
    setPlaying(true);
    setTimeout(() => {
      const audio = audioRef.current;
      if (audio) {
        audio.playbackRate = speed;
        void audio.play().catch(() => setPlaying(false));
      }
    }, 50);
  }

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  }

  if (!activeEp) return null;

  return (
    <div style={{ display: "grid", gap: 28, marginBottom: 56 }}>
      <audio
        ref={audioRef}
        src={activeEp.audioUrl}
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onEnded={() => setPlaying(false)}
      />

      <section
        style={{
          border: "1px solid var(--line)",
          background: "var(--gold-light)",
          padding: 28,
          display: "grid",
          gridTemplateColumns: "220px 1fr",
          gap: 28,
          alignItems: "center",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={activeEp.coverUrl}
          alt={activeEp.title}
          style={{ width: "100%", aspectRatio: "1", objectFit: "cover", border: "1px solid var(--line)" }}
        />

        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 10, letterSpacing: "0.1em", fontWeight: 700, color: "var(--gold-dark)", textTransform: "uppercase" }}>
            <Headphones size={13} />
            <span>
              {activeEp.showName} · EP. {activeEp.episodeNumber}
            </span>
          </div>
          <h2 style={{ fontSize: 30, lineHeight: 1.12 }}>{activeEp.title}</h2>
          <p style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.65, maxWidth: 680 }}>{activeEp.summary}</p>
          <div style={{ fontSize: 11, color: "var(--muted)" }}>
            Hosted by <strong>{activeEp.hostName}</strong> · Duration {activeEp.durationLabel}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginTop: 6,
              padding: "12px 16px",
              background: "var(--surface)",
              border: "1px solid var(--line)",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              className="gold-button"
              onClick={togglePlay}
              style={{ minHeight: 38, padding: "6px 16px", fontSize: 12 }}
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
              {playing ? "Pause" : "Play Briefing"}
            </button>

            <div style={{ flex: 1, minWidth: 180, display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 11, fontVariantNumeric: "tabular-nums" }}>{formatClock(currentTime)}</span>
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                value={currentTime}
                aria-label="Seek audio position"
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setCurrentTime(val);
                  if (audioRef.current) audioRef.current.currentTime = val;
                }}
                style={{ flex: 1, accentColor: "var(--gold)" }}
              />
              <span style={{ fontSize: 11, fontVariantNumeric: "tabular-nums", color: "var(--muted)" }}>
                {formatClock(duration)}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Volume2 size={14} />
              {[1, 1.25, 1.5].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setSpeed(rate)}
                  style={{
                    fontSize: 11,
                    padding: "4px 8px",
                    border: "1px solid var(--line)",
                    background: speed === rate ? "var(--gold)" : "transparent",
                    color: speed === rate ? "#151515" : "inherit",
                    fontWeight: speed === rate ? 700 : 400,
                  }}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div>
        <div className="feed-filters" style={{ marginBottom: 18 }}>
          {shows.map((show) => (
            <button
              key={show}
              type="button"
              className={selectedShow === show ? "active" : ""}
              onClick={() => setSelectedShow(show)}
            >
              {show}
            </button>
          ))}
        </div>

        <div style={{ display: "grid", gap: 12 }}>
          {filtered.map((ep) => {
            const isCurrent = ep.id === activeEp.id;
            return (
              <article
                key={ep.id}
                onClick={() => selectEpisode(ep)}
                style={{
                  display: "grid",
                  gridTemplateColumns: "72px 1fr auto",
                  gap: 16,
                  alignItems: "center",
                  padding: 14,
                  border: "1px solid var(--line)",
                  background: isCurrent ? "var(--gold-light)" : "transparent",
                  cursor: "pointer",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ep.coverUrl} alt={ep.title} style={{ width: 72, height: 72, objectFit: "cover" }} />
                <div>
                  <span className="eyebrow">
                    {ep.showName} · EP. {ep.episodeNumber}
                  </span>
                  <h3 style={{ fontSize: 19, margin: "4px 0" }}>{ep.title}</h3>
                  <p style={{ fontSize: 12, color: "var(--muted)" }}>{ep.summary}</p>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 11, color: "var(--muted)" }}>{ep.durationLabel}</span>
                  <span className="outline-button" style={{ padding: "6px 12px", fontSize: 11 }}>
                    {isCurrent && playing ? <Pause size={12} /> : <Play size={12} />}
                    {isCurrent && playing ? "Playing" : "Listen"}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
