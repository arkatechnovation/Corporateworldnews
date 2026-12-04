"use client";

import { useCallback, useEffect, useState } from "react";

type AuditLog = {
  id: number;
  staffName: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
};

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);

  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async (before?: number) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/audit${before ? `?before=${before}` : ""}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Could not load activity. Please try again.");
      const data = await res.json();
      setLogs(previous => before ? [...previous, ...data.logs] : data.logs);
      setHasMore(data.hasMore);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load activity."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <div>
      <div className="admin-header">
        <div>
          <span className="eyebrow">ACCOUNTABILITY</span>
          <h1>Activity Log</h1>
          <p>See who signed in, published a story, or changed your website.</p>
        </div>
      </div>

      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading activity...</p>}
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Time (IST)</th>
              <th>Staff Member</th>
              <th>Action</th>
              <th>Entity</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {!loading && !logs.length && <tr><td colSpan={5}>No activity recorded yet.</td></tr>}
            {logs.map((log) => (
              <tr key={log.id}>
                <td style={{ fontSize: 11, color: "#777", whiteSpace: "nowrap" }}>
                  {new Date(log.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                </td>
                <td><strong>{log.staffName}</strong></td>
                <td><span className="format-badge">{log.action}</span></td>
                <td>{log.entityType} {log.entityId ? `#${log.entityId}` : ""}</td>
                <td style={{ fontSize: 11, color: "#666" }}>
                  {log.details ? JSON.stringify(log.details) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(hasMore || error) && <button type="button" className="outline-button" disabled={loading} onClick={() => void load(logs.at(-1)?.id)}>{error ? "Try again" : "Load older activity"}</button>}
    </div>
  );
}
