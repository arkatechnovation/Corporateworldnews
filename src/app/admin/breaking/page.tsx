"use client";

import { useEffect, useState } from "react";
import { Zap, Trash2 } from "lucide-react";

type BreakingAlertRow = {
  id: number;
  label: string;
  headline: string;
  targetUrl: string | null;
  priority: number;
  isActive: boolean;
  startsAt: string;
  expiresAt: string | null;
};

export default function AdminBreakingPage() {
  const [alerts, setAlerts] = useState<BreakingAlertRow[]>([]);
  const [label, setLabel] = useState("BREAKING NEWS");
  const [headline, setHeadline] = useState("");
  const [targetUrl, setTargetUrl] = useState("/latest");
  const [ttlMinutes, setTtlMinutes] = useState(120);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/breaking", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setAlerts(data.alerts || []);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/breaking", { cache: "no-store" });
      if (res.ok && active) {
        const data = await res.json();
        setAlerts(data.alerts || []);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function createAlert(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/breaking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, headline, targetUrl, ttlMinutes, isActive: true }),
      });
      if (res.ok) {
        setHeadline("");
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(row: BreakingAlertRow) {
    await fetch("/api/admin/breaking", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, isActive: !row.isActive }),
    });
    await load();
  }

  async function removeAlert(id: number) {
    await fetch(`/api/admin/breaking?id=${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div>
      <div className="admin-header">
        <div>
          <span className="eyebrow">REAL-TIME TICKER</span>
          <h1>Breaking News Desk</h1>
          <p>Push urgent alerts directly to the top of the homepage and live pulse API in under a second.</p>
        </div>
      </div>

      <div className="admin-card">
        <h2>Post New Breaking Alert</h2>
        <form onSubmit={createAlert} style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "180px 1fr 220px 160px", gap: 10 }}>
            <select className="admin-select" value={label} onChange={(e) => setLabel(e.target.value)}>
              <option>BREAKING NEWS</option>
              <option>MARKET ALERT</option>
              <option>DEVELOPING</option>
            </select>
            <input
              className="admin-input"
              required
              placeholder="Breaking headline…"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
            />
            <input
              className="admin-input"
              placeholder="Link (/article/...)"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
            />
            <select
              className="admin-select"
              value={ttlMinutes}
              onChange={(e) => setTtlMinutes(Number(e.target.value))}
            >
              <option value={30}>Expire in 30m</option>
              <option value={60}>Expire in 1h</option>
              <option value={120}>Expire in 2h</option>
              <option value={360}>Expire in 6h</option>
              <option value={0}>Manual only</option>
            </select>
          </div>
          <div>
            <button className="gold-button" type="submit" disabled={busy}>
              <Zap size={14} /> {busy ? "Publishing…" : "Activate Alert Now"}
            </button>
          </div>
        </form>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Status</th>
              <th>Badge</th>
              <th>Headline</th>
              <th>Link</th>
              <th>Expires</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {alerts.map((a) => (
              <tr key={a.id}>
                <td>
                  <button
                    type="button"
                    className={`status-pill ${a.isActive ? "published" : "draft"}`}
                    onClick={() => void toggleActive(a)}
                  >
                    {a.isActive ? "LIVE" : "PAUSED"}
                  </button>
                </td>
                <td>
                  <strong>{a.label}</strong>
                </td>
                <td>{a.headline}</td>
                <td style={{ color: "#777" }}>{a.targetUrl || "/latest"}</td>
                <td style={{ fontSize: 11, color: "#777" }}>
                  {a.expiresAt
                    ? new Date(a.expiresAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })
                    : "Manual"}
                </td>
                <td>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Delete alert"
                    onClick={() => void removeAlert(a.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
