"use client";

import { useEffect, useState } from "react";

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

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/admin/audience", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
      }
    }
    void load();
  }, []);

  return (
    <div>
      <div className="admin-header">
        <div>
          <span className="eyebrow">ACCOUNTABILITY</span>
          <h1>Newsroom Audit Log</h1>
          <p>Chronological record of logins, article publishes, frontpage slot edits and market terminal updates.</p>
        </div>
      </div>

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
    </div>
  );
}
