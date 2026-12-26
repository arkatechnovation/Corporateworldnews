"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";

type SlotItem = {
  articleId: number;
  articleTitle: string;
  articleSlug: string;
  categoryShort: string;
  customHeadline: string;
  customSummary: string;
};

type Candidate = {
  id: number;
  slug: string;
  title: string;
  summary: string;
  categoryShort: string;
};

const ZONES = [
  { key: "hero_lead", label: "Hero Lead Story (1 slot)", max: 1 },
  { key: "hero_spotlight", label: "Hero Spotlight Rail (2 slots)", max: 2 },
  { key: "hero_perspective", label: "Hero Daily Perspective (1 slot)", max: 1 },
  { key: "corporate_feature", label: "Top Corporate Feature (1 slot)", max: 1 },
  { key: "corporate_mid", label: "Corporate Middle Pair (2 slots)", max: 2 },
  { key: "corporate_radar", label: "Corporate On The Radar (4 slots)", max: 4 },
  { key: "latest_main", label: "Latest News Feed (4 slots)", max: 4 },
  { key: "most_read", label: "Most Read Numbered List (5 slots)", max: 5 },
  { key: "market_feature", label: "Market Feature (1 slot)", max: 1 },
  { key: "market_brief", label: "Market Briefs (2 slots)", max: 2 },
  { key: "world_feature", label: "Corporate World Hero (1 slot)", max: 1 },
  { key: "world_story", label: "Corporate World List (4 slots)", max: 4 },
  { key: "industry_feature", label: "Industry Feature (1 slot)", max: 1 },
  { key: "tech_feature", label: "Technology Feature (1 slot)", max: 1 },
  { key: "opinion_grid", label: "Opinion 3-Column Grid (3 slots)", max: 3 },
  { key: "premium_carousel", label: "The Premium Edit Carousel (6 slots)", max: 6 },
];

export default function AdminFrontpagePage() {
  const [edition, setEdition] = useState<"india" | "global">("india");
  const [zone, setZone] = useState(ZONES[0].key);
  const [allSlots, setAllSlots] = useState<Record<string, SlotItem[]>>({});
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [pickerSearch, setPickerSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch(`/api/admin/frontpage?edition=${edition}`, { cache: "no-store" });
      if (res.ok && active) {
        const data = await res.json();
        const grouped: Record<string, SlotItem[]> = {};
        for (const s of data.slots || []) {
          if (!grouped[s.zone]) grouped[s.zone] = [];
          grouped[s.zone].push({
            articleId: s.articleId,
            articleTitle: s.articleTitle,
            articleSlug: s.articleSlug,
            categoryShort: s.categoryShort,
            customHeadline: s.customHeadline || "",
            customSummary: s.customSummary || "",
          });
        }
        setAllSlots(grouped);
        setCandidates(data.candidates || []);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [edition]);

  const currentItems = allSlots[zone] || [];

  function setZoneItems(next: SlotItem[]) {
    setAllSlots((prev) => ({ ...prev, [zone]: next }));
  }

  function moveItem(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= currentItems.length) return;
    const copy = [...currentItems];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setZoneItems(copy);
  }

  function pinArticle(c: Candidate) {
    if (currentItems.some((i) => i.articleId === c.id)) return;
    setZoneItems([
      ...currentItems,
      {
        articleId: c.id,
        articleTitle: c.title,
        articleSlug: c.slug,
        categoryShort: c.categoryShort,
        customHeadline: "",
        customSummary: "",
      },
    ]);
  }

  async function saveZone() {
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/frontpage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          edition,
          zone,
          items: currentItems.map((i) => ({
            articleId: i.articleId,
            customHeadline: i.customHeadline || null,
            customSummary: i.customSummary || null,
          })),
        }),
      });
      if (res.ok) setMessage("Frontpage zone updated live!");
    } finally {
      setSaving(false);
    }
  }

  const filteredCandidates = candidates.filter((c) =>
    `${c.title} ${c.categoryShort}`.toLowerCase().includes(pickerSearch.toLowerCase())
  );

  return (
    <div>
      <div className="admin-header">
        <div>
          <span className="eyebrow">HOMEPAGE</span>
          <h1>Homepage Layout</h1>
          <p>Choose which stories appear on the homepage and in what order. Empty positions show the latest news automatically.</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <select
            className="admin-select"
            value={edition}
            onChange={(e) => setEdition(e.target.value as "india" | "global")}
          >
            <option value="india">India Edition</option>
            <option value="global">Global Edition</option>
          </select>
          <button className="gold-button" onClick={saveZone} disabled={saving}>
            <Save size={14} /> {saving ? "Saving…" : "Save & Publish Zone"}
          </button>
        </div>
      </div>

      {message && (
        <div className="admin-card" style={{ background: "var(--gold-light)", borderColor: "var(--gold)" }}>
          <strong>{message}</strong>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "var(--admin-columns, 280px 1fr 1fr)", gap: 16, alignItems: "start" }}>
        <div className="admin-card">
          <h2>Homepage Zones</h2>
          <div style={{ display: "grid", gap: 6 }}>
            {ZONES.map((z) => (
              <button
                key={z.key}
                type="button"
                onClick={() => {
                  setZone(z.key);
                  setMessage("");
                }}
                style={{
                  textAlign: "left",
                  padding: "9px 10px",
                  border: "1px solid",
                  borderColor: zone === z.key ? "var(--gold)" : "var(--line)",
                  background: zone === z.key ? "var(--gold-light)" : "#fff",
                  fontSize: 12,
                }}
              >
                <strong style={{ display: "block" }}>{z.label}</strong>
                <span style={{ fontSize: 10, color: "#777" }}>
                  {(allSlots[z.key] || []).length} pinned
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="admin-card">
          <h2>Pinned in Zone ({currentItems.length})</h2>
          <div style={{ display: "grid", gap: 10 }}>
            {currentItems.length === 0 ? (
              <p style={{ fontSize: 12, color: "#777" }}>
                No pinned items in this slot yet — the homepage will auto-fill from latest published stories.
              </p>
            ) : (
              currentItems.map((item, idx) => (
                <div key={item.articleId} style={{ border: "1px solid var(--line)", padding: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span className="eyebrow">
                      #{idx + 1} · {item.categoryShort}
                    </span>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => moveItem(idx, -1)}
                        aria-label="Move up"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => moveItem(idx, 1)}
                        aria-label="Move down"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => setZoneItems(currentItems.filter((i) => i.articleId !== item.articleId))}
                        aria-label="Remove"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <strong style={{ display: "block", margin: "6px 0", fontSize: 13 }}>
                    {item.articleTitle}
                  </strong>
                  <input
                    className="admin-input"
                    placeholder="Optional frontpage headline override…"
                    value={item.customHeadline}
                    onChange={(e) => {
                      const next = [...currentItems];
                      next[idx] = { ...item, customHeadline: e.target.value };
                      setZoneItems(next);
                    }}
                  />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="admin-card">
          <h2>Pin Published Story</h2>
          <input
            className="admin-input"
            placeholder="Search published stories…"
            value={pickerSearch}
            onChange={(e) => setPickerSearch(e.target.value)}
            style={{ marginBottom: 10 }}
          />
          <div style={{ display: "grid", gap: 8, maxHeight: 540, overflowY: "auto" }}>
            {filteredCandidates.slice(0, 30).map((c) => {
              const pinned = currentItems.some((i) => i.articleId === c.id);
              return (
                <div
                  key={c.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                    padding: "8px 0",
                    borderBottom: "1px solid var(--line)",
                    fontSize: 12,
                  }}
                >
                  <div>
                    <span className="eyebrow">{c.categoryShort}</span>
                    <div style={{ fontWeight: 500 }}>{c.title}</div>
                  </div>
                  <button
                    type="button"
                    className="outline-button"
                    disabled={pinned}
                    style={{ padding: "5px 10px", fontSize: 11 }}
                    onClick={() => pinArticle(c)}
                  >
                    <Plus size={12} /> {pinned ? "Pinned" : "Pin"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
