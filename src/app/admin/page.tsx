"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Zap, Plus, Radio, TrendingUp, ArrowRight } from "lucide-react";

type OverviewData = {
  counts: Record<string, number>;
  activeAlerts: Array<{ id: number; label: string; headline: string; isActive: boolean }>;
  activeLive: Array<{ id: number; slug: string; title: string }>;
  marketLastUpdated: string | null;
  subscriberCount: number;
  unreadMessages: number;
  recentLogs: Array<{ id: number; staffName: string; action: string; entityType: string; createdAt: string }>;
  recentArticles: Array<{ id: number; slug: string; title: string; status: string; updatedAt: string; isPremium: boolean }>;
};

export default function AdminDashboardPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [headline, setHeadline] = useState("");
  const [label, setLabel] = useState("BREAKING NEWS");
  const [targetUrl, setTargetUrl] = useState("/latest");
  const [statusMsg, setStatusMsg] = useState("");

  async function load() {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.ok && active) setData(await res.json());
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function publishQuickAlert(e: React.FormEvent) {
    e.preventDefault();
    if (!headline.trim()) return;
    setStatusMsg("Publishing alert…");
    const res = await fetch("/api/admin/breaking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label, headline, targetUrl, isActive: true, ttlMinutes: 120 }),
    });
    if (res.ok) {
      setHeadline("");
      setStatusMsg("Live on homepage now.");
      await load();
    } else {
      setStatusMsg("Could not publish alert.");
    }
  }

  return (
    <div>
      <div className="admin-header">
        <div>
          <span className="eyebrow">REAL-TIME OPERATIONS</span>
          <h1>Newsroom Command Desk</h1>
          <p>Publish breaking news, curate the frontpage, update markets and monitor database sync in real time.</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <Link href="/admin/markets" className="outline-button" style={{ fontSize: 12 }}>
            <TrendingUp size={14} /> Update Markets
          </Link>
          <Link href="/admin/live" className="outline-button" style={{ fontSize: 12 }}>
            <Radio size={14} /> Live Blog Desk
          </Link>
          <Link href="/admin/articles/new" className="gold-button" style={{ fontSize: 12 }}>
            <Plus size={14} /> Write Story
          </Link>
        </div>
      </div>

      <div className="admin-kpi-grid">
        <div className="admin-kpi">
          <span>Published Stories</span>
          <strong>{data?.counts.published ?? "—"}</strong>
        </div>
        <div className="admin-kpi">
          <span>Drafts & In Review</span>
          <strong>{(data?.counts.draft ?? 0) + (data?.counts.in_review ?? 0)}</strong>
        </div>
        <div className="admin-kpi">
          <span>Active Breaking Alerts</span>
          <strong>{data?.activeAlerts.length ?? "—"}</strong>
        </div>
        <div className="admin-kpi">
          <span>Active Live Blogs</span>
          <strong>{data?.activeLive.length ?? "—"}</strong>
        </div>
        <div className="admin-kpi">
          <span>Newsletter Subscribers</span>
          <strong>{data?.subscriberCount ?? "—"}</strong>
        </div>
        <div className="admin-kpi">
          <span>Unread Reader Tips</span>
          <strong>{data?.unreadMessages ?? "—"}</strong>
        </div>
      </div>

      <div className="admin-card">
        <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Zap size={18} color="#946b2d" /> 1-Click Breaking Ticker Push
        </h2>
        <form
          onSubmit={publishQuickAlert}
          style={{ display: "grid", gridTemplateColumns: "180px 1fr 220px auto", gap: 10, alignItems: "center" }}
        >
          <select className="admin-select" value={label} onChange={(e) => setLabel(e.target.value)}>
            <option>BREAKING NEWS</option>
            <option>MARKET ALERT</option>
            <option>DEVELOPING</option>
          </select>
          <input
            className="admin-input"
            placeholder="Type breaking headline to push to homepage immediately…"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            required
          />
          <input
            className="admin-input"
            placeholder="Target path (/article/...)"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
          />
          <button className="gold-button" type="submit">
            Push Live <ArrowRight size={14} />
          </button>
        </form>
        {statusMsg && <p style={{ fontSize: 12, color: "var(--gold-dark)", marginTop: 8 }}>{statusMsg}</p>}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 18 }}>
        <div className="admin-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>Recently Updated Stories</h2>
            <Link href="/admin/articles" className="text-link">
              All stories <ArrowRight size={13} />
            </Link>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Headline</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {data?.recentArticles.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <Link href={`/admin/articles/${a.id}`} style={{ fontWeight: 500 }}>
                        {a.title}
                      </Link>
                    </td>
                    <td>
                      <span className={`status-pill ${a.status}`}>{a.status}</span>
                    </td>
                    <td style={{ color: "#777", fontSize: 11 }}>
                      {new Date(a.updatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="admin-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>Recent Newsroom Audit</h2>
            <Link href="/admin/audit" className="text-link">
              Full log <ArrowRight size={13} />
            </Link>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {data?.recentLogs.map((log) => (
              <div key={log.id} style={{ borderBottom: "1px solid var(--line)", paddingBottom: 8, fontSize: 12 }}>
                <strong>{log.staffName}</strong> · <span style={{ color: "var(--gold-dark)" }}>{log.action}</span>
                <div style={{ fontSize: 10, color: "#888" }}>
                  {log.entityType} · {new Date(log.createdAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
