"use client";

import Link from "next/link";
import { useReader } from "@/components/reader-provider";
import { ArrowRight, Bookmark, Sparkles, UserRound } from "lucide-react";

export default function ReaderAccountPage() {
  const { reader, openAccount, saved, edition, setEdition } = useReader();

  async function toggleMembership() {
    if (!reader) {
      openAccount();
      return;
    }
    const nextTier = reader.tier === "premium" ? "free" : "premium";
    const res = await fetch("/api/reader/auth", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tier: nextTier }),
    });
    if (res.ok) window.location.reload();
  }

  return (
    <main className="container" id="main-content">
      <div className="page-heading">
        <span className="eyebrow">READER MEMBERSHIP & READING LIST</span>
        <h1>{reader ? `Welcome, ${reader.name}.` : "Your Corporate News Account"}</h1>
        <p>
          Manage your Corporate News Premium membership, saved reading list and regional edition preferences.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, margin: "24px 0 48px" }}>
        <div className="admin-card">
          <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <UserRound size={18} /> Profile & Membership
          </h2>
          {reader ? (
            <div style={{ display: "grid", gap: 12 }}>
              <p style={{ fontSize: 13 }}>
                Signed in as <strong>{reader.email}</strong>
              </p>
              <p style={{ fontSize: 13 }}>
                Current Plan:{" "}
                <strong style={{ color: "var(--gold-dark)", textTransform: "uppercase" }}>
                  {reader.tier}
                </strong>
              </p>
              <label style={{ fontSize: 12, display: "grid", gap: 4, maxWidth: 240 }}>
                Preferred Edition
                <select
                  className="admin-select"
                  value={edition}
                  onChange={(e) => setEdition(e.target.value)}
                >
                  <option value="India">India</option>
                  <option value="Global">Global</option>
                </select>
              </label>
              <div style={{ display: "flex", gap: 10 }}>
                <button className="gold-button" type="button" onClick={toggleMembership}>
                  <Sparkles size={14} />
                  {reader.tier === "premium" ? "Switch to Free Tier" : "Activate Premium Membership"}
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              <p style={{ fontSize: 13, color: "#666" }}>
                Create a free reader account or sign in to unlock Premium deep dives and sync bookmarks across devices.
              </p>
              <button className="gold-button" type="button" onClick={openAccount} style={{ width: "max-content" }}>
                Sign In / Create Account <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>

        <div className="admin-card">
          <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Bookmark size={18} /> Saved Reading List ({saved.length})
          </h2>
          {saved.length ? (
            <div style={{ display: "grid", gap: 10 }}>
              {saved.map((slug) => (
                <Link
                  key={slug}
                  href={`/article/${slug}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "10px 0",
                    borderBottom: "1px solid var(--line)",
                    fontSize: 13,
                    fontWeight: 500,
                  }}
                >
                  <span>{slug.replace(/-/g, " ")}</span>
                  <ArrowRight size={14} />
                </Link>
              ))}
            </div>
          ) : (
            <p style={{ fontSize: 13, color: "#666" }}>
              No saved stories yet. Click the bookmark icon on any story to save it here.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
