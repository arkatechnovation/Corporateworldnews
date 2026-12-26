"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ExternalLink, Save } from "lucide-react";

type EditionRow = {
  id: number;
  editionDate: string;
  region: string;
  volumeLabel: string;
  status: string;
  leadArticleId: number | null;
  featuredArticleIds: number[];
  marketSummary: string;
  editorsNote: string;
};

type ArticleOption = {
  id: number;
  title: string;
  slug: string;
  topic: string;
};

export default function AdminEpaperPage() {
  const [editions, setEditions] = useState<EditionRow[]>([]);
  const [articles, setArticles] = useState<ArticleOption[]>([]);
  const [editionDate, setEditionDate] = useState(
    new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
  );
  const [region, setRegion] = useState<"india" | "global">("india");
  const [volumeLabel, setVolumeLabel] = useState("INDIA EDITION · VOL. 01");
  const [leadArticleId, setLeadArticleId] = useState<number>(0);
  const [featuredIds, setFeaturedIds] = useState<number[]>([]);
  const [marketSummary, setMarketSummary] = useState(
    "NIFTY 50: 25,342.80 (+0.72%) · SENSEX: 82,725.28 (+0.68%) · BANK NIFTY: 56,184.30 (+0.91%)"
  );
  const [editorsNote, setEditorsNote] = useState(
    "Independent reporting. Meaningful context. Every day. Corporate News brings clarity to a world of business headlines."
  );
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/epaper", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setEditions(data.editions || []);
      setArticles(data.articles || []);
      if (data.editions?.[0]) {
        const latest: EditionRow = data.editions[0];
        setEditionDate(latest.editionDate);
        setVolumeLabel(latest.volumeLabel);
        if (latest.leadArticleId) setLeadArticleId(latest.leadArticleId);
        setFeaturedIds(latest.featuredArticleIds || []);
        setMarketSummary(latest.marketSummary);
        setEditorsNote(latest.editorsNote);
      } else if (data.articles?.[0]) {
        setLeadArticleId(data.articles[0].id);
      }
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/epaper", { cache: "no-store" });
      if (res.ok && active) {
        const data = await res.json();
        setEditions(data.editions || []);
        setArticles(data.articles || []);
        if (data.editions?.[0]) {
          const latest: EditionRow = data.editions[0];
          setEditionDate(latest.editionDate);
          setVolumeLabel(latest.volumeLabel);
          if (latest.leadArticleId) setLeadArticleId(latest.leadArticleId);
          setFeaturedIds(latest.featuredArticleIds || []);
          setMarketSummary(latest.marketSummary);
          setEditorsNote(latest.editorsNote);
        } else if (data.articles?.[0]) {
          setLeadArticleId(data.articles[0].id);
        }
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function publishEdition(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/epaper", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          editionDate,
          region,
          volumeLabel,
          status: "published",
          leadArticleId,
          featuredArticleIds: featuredIds,
          marketSummary,
          editorsNote,
        }),
      });
      if (res.ok) {
        setMessage(`Published ${editionDate} (${region}) ePaper!`);
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  function toggleFeatured(id: number) {
    setFeaturedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(0, 5)
    );
  }

  return (
    <div>
      <div className="admin-header">
        <div>
          <span className="eyebrow">DAILY DIGITAL EDITION</span>
          <h1>ePaper Editions</h1>
          <p>Choose the lead story and featured articles for a daily digital edition, then publish it for readers.</p>
        </div>
        <Link href="/epaper" target="_blank" className="outline-button">
          View Live ePaper <ExternalLink size={13} />
        </Link>
      </div>

      {message && (
        <div className="admin-card" style={{ background: "var(--gold-light)", borderColor: "var(--gold)" }}>
          <strong>{message}</strong>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "var(--admin-columns, 1.3fr .8fr)", gap: 18 }}>
        <form onSubmit={publishEdition} className="admin-card" style={{ display: "grid", gap: 12 }}>
          <h2>Compose Edition</h2>
          <div style={{ display: "grid", gridTemplateColumns: "var(--admin-columns, 150px 130px 1fr)", gap: 10 }}>
            <input
              className="admin-input"
              type="date"
              value={editionDate}
              onChange={(e) => setEditionDate(e.target.value)}
            />
            <select
              className="admin-select"
              value={region}
              onChange={(e) => setRegion(e.target.value as "india" | "global")}
            >
              <option value="india">India</option>
              <option value="global">Global</option>
            </select>
            <input
              className="admin-input"
              value={volumeLabel}
              onChange={(e) => setVolumeLabel(e.target.value)}
            />
          </div>

          <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
            Lead Broadsheet Story
            <select
              className="admin-select"
              value={leadArticleId}
              onChange={(e) => setLeadArticleId(Number(e.target.value))}
            >
              {articles.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </label>

          <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
            Market Intelligence Line
            <input
              className="admin-input"
              value={marketSummary}
              onChange={(e) => setMarketSummary(e.target.value)}
            />
          </label>

          <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
            Editor’s Perspective
            <textarea
              className="admin-textarea"
              rows={2}
              value={editorsNote}
              onChange={(e) => setEditorsNote(e.target.value)}
            />
          </label>

          <div>
            <strong style={{ fontSize: 12, display: "block", marginBottom: 6 }}>
              Secondary Column Stories ({featuredIds.length} selected)
            </strong>
            <div style={{ maxHeight: 220, overflowY: "auto", border: "1px solid var(--line)", padding: 8 }}>
              {articles.slice(0, 20).map((a) => (
                <label
                  key={a.id}
                  style={{ display: "flex", gap: 8, alignItems: "center", padding: "4px 0", fontSize: 12 }}
                >
                  <input
                    type="checkbox"
                    checked={featuredIds.includes(a.id)}
                    onChange={() => toggleFeatured(a.id)}
                  />
                  <span>{a.title}</span>
                </label>
              ))}
            </div>
          </div>

          <button className="gold-button" type="submit" disabled={busy}>
            <Save size={14} /> {busy ? "Publishing…" : "Publish ePaper Edition"}
          </button>
        </form>

        <div className="admin-card">
          <h2>Published Editions ({editions.length})</h2>
          <div style={{ display: "grid", gap: 8 }}>
            {editions.map((ed) => (
              <div key={ed.id} style={{ borderBottom: "1px solid var(--line)", paddingBottom: 8, fontSize: 12 }}>
                <strong>{ed.editionDate}</strong> · <span className="eyebrow">{ed.region}</span>
                <div style={{ fontSize: 11, color: "#666" }}>{ed.volumeLabel}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
