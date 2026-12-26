"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";

type AuthorRow = { id: number; slug: string; name: string; roleTitle: string; bio: string; image: string };
type CategoryRow = { id: number; slug: string; name: string; shortName: string; topics: string[] };
type TagRow = { id: number; slug: string; name: string; type: string; tickerSymbol: string | null; exchange: string | null };

export default function AdminTaxonomyPage() {
  const [authors, setAuthors] = useState<AuthorRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [tags, setTags] = useState<TagRow[]>([]);

  const [authorForm, setAuthorForm] = useState({
    name: "",
    roleTitle: "",
    bio: "",
    image: "https://images.pexels.com/photos/34299170/pexels-photo-34299170.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=700&w=600",
  });
  const [tagForm, setTagForm] = useState({
    name: "",
    type: "company",
    tickerSymbol: "",
    exchange: "NSE",
    description: "",
  });

  async function load() {
    const res = await fetch("/api/admin/taxonomy", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setAuthors(data.authors || []);
      setCategories(data.categories || []);
      setTags(data.tags || []);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/taxonomy", { cache: "no-store" });
      if (res.ok && active) {
        const data = await res.json();
        setAuthors(data.authors || []);
        setCategories(data.categories || []);
        setTags(data.tags || []);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function createAuthor(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/taxonomy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "author", ...authorForm }),
    });
    if (res.ok) {
      setAuthorForm({ ...authorForm, name: "", roleTitle: "", bio: "" });
      await load();
    }
  }

  async function createTag(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/taxonomy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "tag", ...tagForm }),
    });
    if (res.ok) {
      setTagForm({ name: "", type: "company", tickerSymbol: "", exchange: "NSE", description: "" });
      await load();
    }
  }

  return (
    <div>
      <div className="admin-header">
        <div>
          <span className="eyebrow">NEWS ORGANIZATION</span>
          <h1>Categories, Authors & Tags</h1>
          <p>Add news categories, author profiles, and company or topic tags to organize your stories.</p>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "var(--admin-columns, 1fr 1fr)", gap: 18 }}>
        <div className="admin-card">
          <h2>Journalists & Columnists ({authors.length})</h2>
          <form onSubmit={createAuthor} style={{ display: "grid", gap: 8, marginBottom: 16 }}>
            <input
              className="admin-input"
              required
              placeholder="Author full name"
              value={authorForm.name}
              onChange={(e) => setAuthorForm({ ...authorForm, name: e.target.value })}
            />
            <input
              className="admin-input"
              required
              placeholder="Role (e.g. Senior Markets Editor)"
              value={authorForm.roleTitle}
              onChange={(e) => setAuthorForm({ ...authorForm, roleTitle: e.target.value })}
            />
            <textarea
              className="admin-textarea"
              rows={2}
              required
              placeholder="Short journalist bio…"
              value={authorForm.bio}
              onChange={(e) => setAuthorForm({ ...authorForm, bio: e.target.value })}
            />
            <button className="gold-button" type="submit">
              <Plus size={14} /> Add Author
            </button>
          </form>

          <div style={{ display: "grid", gap: 10 }}>
            {authors.map((a) => (
              <div key={a.id} style={{ display: "flex", gap: 10, alignItems: "center", borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.image} alt={a.name} style={{ width: 38, height: 38, borderRadius: "50%" }} />
                <div>
                  <strong style={{ fontSize: 13 }}>{a.name}</strong>
                  <div style={{ fontSize: 11, color: "#777" }}>{a.roleTitle}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="admin-card">
          <h2>Companies & Topic Tags ({tags.length})</h2>
          <form onSubmit={createTag} style={{ display: "grid", gap: 8, marginBottom: 16 }}>
            <div style={{ display: "grid", gridTemplateColumns: "var(--admin-columns, 1fr 120px)", gap: 8 }}>
              <input
                className="admin-input"
                required
                placeholder="Company or Topic name"
                value={tagForm.name}
                onChange={(e) => setTagForm({ ...tagForm, name: e.target.value })}
              />
              <select
                className="admin-select"
                value={tagForm.type}
                onChange={(e) => setTagForm({ ...tagForm, type: e.target.value })}
              >
                <option value="company">Company</option>
                <option value="topic">Topic</option>
              </select>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "var(--admin-columns, 1fr 120px)", gap: 8 }}>
              <input
                className="admin-input"
                placeholder="Ticker Symbol (e.g. RELIANCE)"
                value={tagForm.tickerSymbol}
                onChange={(e) => setTagForm({ ...tagForm, tickerSymbol: e.target.value })}
              />
              <input
                className="admin-input"
                placeholder="Exchange"
                value={tagForm.exchange}
                onChange={(e) => setTagForm({ ...tagForm, exchange: e.target.value })}
              />
            </div>
            <button className="outline-button" type="submit">
              <Plus size={14} /> Add Tag / Company
            </button>
          </form>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {tags.map((t) => (
              <span key={t.id} className="format-badge">
                {t.name} {t.tickerSymbol ? `(${t.tickerSymbol})` : ""}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="admin-card" style={{ marginTop: 18 }}>
        <h2>Sections ({categories.length})</h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Slug</th>
                <th>Name</th>
                <th>Nav Label</th>
                <th>Topics</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id}>
                  <td><code>/{c.slug}</code></td>
                  <td><strong>{c.name}</strong></td>
                  <td>{c.shortName}</td>
                  <td style={{ fontSize: 11, color: "#666" }}>{c.topics.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
