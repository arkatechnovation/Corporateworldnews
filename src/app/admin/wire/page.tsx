"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ExternalLink, FilePlus2, RefreshCw, Zap } from "lucide-react";

type WireRow = {
  id: number;
  source: string;
  category: string;
  title: string;
  summary: string;
  url: string;
  publishedAt: string;
  importedArticleId: number | null;
};

export default function AdminWirePage() {
  const router = useRouter();
  const [items, setItems] = useState<WireRow[]>([]);
  const [sourceFilter, setSourceFilter] = useState("All");
  const [syncing, setSyncing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/wire", { cache: "no-store" });
      if (res.ok && active) {
        const data = await res.json();
        setItems(data.items || []);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function syncNow() {
    setSyncing(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/wire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setNotice(`Checked ${data.result.feedsChecked} feeds · ${data.result.inserted} new releases added.`);
      }
    } finally {
      setSyncing(false);
    }
  }

  async function importToStudio(wireId: number) {
    setBusyId(wireId);
    try {
      const res = await fetch("/api/admin/wire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "import", wireId }),
      });
      if (res.ok) {
        const data = await res.json();
        router.push(`/admin/articles/${data.articleId}`);
      }
    } finally {
      setBusyId(null);
    }
  }

  async function pushBreaking(row: WireRow) {
    setBusyId(row.id);
    try {
      const res = await fetch("/api/admin/breaking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: row.source.includes("RBI") ? "MARKET ALERT" : "BREAKING NEWS",
          headline: row.title,
          targetUrl: "/wire",
          ttlMinutes: 120,
        }),
      });
      if (res.ok) setNotice(`Pushed "${row.title}" to Breaking Ticker!`);
    } finally {
      setBusyId(null);
    }
  }

  const sources = ["All", ...Array.from(new Set(items.map((i) => i.source)))];
  const filtered = sourceFilter === "All" ? items : items.filter((i) => i.source === sourceFilter);

  return (
    <div>
      <div className="admin-header">
        <div>
          <span className="eyebrow">OPEN-SOURCE RSS INGESTION</span>
          <h1>News & Regulatory Wire</h1>
          <p>Pull live feeds from RBI Official, Mint Markets, Mint Companies, The Hindu Business & PIB India, and convert any wire release into a story draft in one click.</p>
        </div>
        <button className="gold-button" onClick={syncNow} disabled={syncing}>
          <RefreshCw size={14} /> {syncing ? "Syncing Feeds…" : "Sync Open Feeds Now"}
        </button>
      </div>

      {notice && (
        <div className="admin-card" style={{ background: "var(--gold-light)", borderColor: "var(--gold)" }}>
          <strong>{notice}</strong>
        </div>
      )}

      <div className="feed-filters" style={{ marginBottom: 16 }}>
        {sources.map((src) => (
          <button
            key={src}
            type="button"
            className={sourceFilter === src ? "active" : ""}
            onClick={() => setSourceFilter(src)}
          >
            {src}
          </button>
        ))}
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Source</th>
              <th>Release Headline & Summary</th>
              <th>Published</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item.id}>
                <td style={{ whiteSpace: "nowrap" }}>
                  <span className="format-badge">{item.source}</span>
                  <div style={{ fontSize: 10, color: "#777", marginTop: 4 }}>{item.category}</div>
                </td>
                <td>
                  <a href={item.url} target="_blank" rel="noreferrer" style={{ fontWeight: 600, fontSize: 13 }}>
                    {item.title} <ExternalLink size={11} style={{ display: "inline" }} />
                  </a>
                  {item.summary && (
                    <p style={{ fontSize: 11, color: "#666", marginTop: 4 }}>{item.summary}</p>
                  )}
                </td>
                <td style={{ fontSize: 11, color: "#777", whiteSpace: "nowrap" }}>
                  {new Date(item.publishedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                </td>
                <td>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {item.importedArticleId ? (
                      <Link
                        href={`/admin/articles/${item.importedArticleId}`}
                        className="outline-button"
                        style={{ padding: "4px 9px", fontSize: 11 }}
                      >
                        Open Draft
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="gold-button"
                        style={{ minHeight: 28, padding: "4px 10px", fontSize: 11 }}
                        disabled={busyId === item.id}
                        onClick={() => void importToStudio(item.id)}
                      >
                        <FilePlus2 size={12} /> Import Draft
                      </button>
                    )}
                    <button
                      type="button"
                      className="outline-button"
                      style={{ padding: "4px 9px", fontSize: 11 }}
                      disabled={busyId === item.id}
                      onClick={() => void pushBreaking(item)}
                    >
                      <Zap size={12} /> Break
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
