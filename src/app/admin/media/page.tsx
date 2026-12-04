"use client";

import { useEffect, useState } from "react";
import { Copy, Plus, Trash2, Upload } from "lucide-react";

type MediaAsset = {
  id: number;
  url: string;
  filename: string;
  altText: string;
  credit: string | null;
  sourceType: string;
};

export default function AdminMediaPage() {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [altText, setAltText] = useState("");
  const [credit, setCredit] = useState("Corporate News");
  const [extUrl, setExtUrl] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/media", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setAssets(data.assets || []);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/media", { cache: "no-store" });
      if (res.ok && active) {
        const data = await res.json();
        setAssets(data.assets || []);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function uploadFile(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("altText", altText || file.name);
      fd.append("credit", credit);
      const res = await fetch("/api/admin/media", { method: "POST", body: fd });
      if (res.ok) {
        setFile(null);
        setAltText("");
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function addExternal(e: React.FormEvent) {
    e.preventDefault();
    if (!extUrl.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: extUrl, altText: altText || "Editorial photo", credit }),
      });
      if (res.ok) {
        setExtUrl("");
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    await fetch(`/api/admin/media?id=${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div>
      <div className="admin-header">
        <div>
          <span className="eyebrow">VISUAL ASSETS</span>
          <h1>Media Library</h1>
          <p>Upload editorial photography to local storage or register external image URLs with alt text and credits.</p>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
        <div className="admin-card">
          <h2>Upload Image File</h2>
          <form onSubmit={uploadFile} style={{ display: "grid", gap: 10 }}>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            <input
              className="admin-input"
              placeholder="Alt text description"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
            />
            <input
              className="admin-input"
              placeholder="Photo credit"
              value={credit}
              onChange={(e) => setCredit(e.target.value)}
            />
            <button className="gold-button" type="submit" disabled={!file || busy}>
              <Upload size={14} /> Upload Image
            </button>
          </form>
        </div>

        <div className="admin-card">
          <h2>Import External / Pexels URL</h2>
          <form onSubmit={addExternal} style={{ display: "grid", gap: 10 }}>
            <input
              className="admin-input"
              placeholder="https://images.pexels.com/..."
              value={extUrl}
              onChange={(e) => setExtUrl(e.target.value)}
              required
            />
            <input
              className="admin-input"
              placeholder="Alt text description"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
            />
            <button className="outline-button" type="submit" disabled={busy}>
              <Plus size={14} /> Save URL to Library
            </button>
          </form>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
          gap: 14,
        }}
      >
        {assets.map((asset) => (
          <div key={asset.id} className="admin-card" style={{ padding: 10, margin: 0 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={asset.url}
              alt={asset.altText}
              style={{ width: "100%", height: 130, objectFit: "cover", marginBottom: 8 }}
            />
            <div style={{ fontSize: 11, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {asset.altText || asset.filename}
            </div>
            <div style={{ fontSize: 10, color: "#777", marginBottom: 8 }}>
              {asset.credit || asset.sourceType}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <button
                type="button"
                className="outline-button"
                style={{ padding: "4px 8px", fontSize: 10 }}
                onClick={() => {
                  void navigator.clipboard.writeText(asset.url);
                  setCopiedId(asset.id);
                  setTimeout(() => setCopiedId(null), 1500);
                }}
              >
                <Copy size={11} /> {copiedId === asset.id ? "Copied!" : "Copy URL"}
              </button>
              <button
                type="button"
                className="icon-button"
                onClick={() => void remove(asset.id)}
                aria-label="Delete media"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
