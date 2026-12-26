"use client";

import { useEffect, useState } from "react";
import { KeyRound, Plus, UserCheck, UserX } from "lucide-react";

type StaffRow = {
  id: number;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

const ROLES = [
  { value: "reporter", label: "Reporter" },
  { value: "market_ops", label: "Market Ops" },
  { value: "editor", label: "Editor" },
  { value: "managing_editor", label: "Managing Editor" },
  { value: "super_admin", label: "Super Admin" },
];

export default function AdminStaffPage() {
  const [users, setUsers] = useState<StaffRow[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("reporter");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setError("");
    const res = await fetch("/api/admin/staff", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Unable to load staff directory (requires Managing Editor or Super Admin role).");
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/staff", { cache: "no-store" });
      if (!active) return;
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Unable to load staff directory (requires Managing Editor or Super Admin role).");
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function createStaff(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create staff user.");
        return;
      }
      setName("");
      setEmail("");
      setPassword("");
      setRole("reporter");
      setNotice(`Created staff account for ${data.user.email}.`);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function updateRole(id: number, nextRole: string) {
    setError("");
    const res = await fetch("/api/admin/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not update role.");
      return;
    }
    setNotice("Updated staff role.");
    await load();
  }

  async function toggleActive(row: StaffRow) {
    setError("");
    const res = await fetch("/api/admin/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, isActive: !row.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not update status.");
      return;
    }
    await load();
  }

  async function resetPassword(row: StaffRow) {
    const nextPassword = window.prompt(`Enter new password for ${row.name} (min 8 chars):`);
    if (!nextPassword) return;
    setError("");
    const res = await fetch("/api/admin/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, newPassword: nextPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not reset password.");
      return;
    }
    setNotice(`Password reset for ${row.email}.`);
  }

  return (
    <div>
      <div className="admin-header">
        <div>
          <span className="eyebrow">ACCESS CONTROL & RBAC</span>
          <h1>Staff &amp; Role Management</h1>
          <p>Invite newsroom staff, assign RBAC roles, reset passwords, and activate or deactivate accounts.</p>
        </div>
      </div>

      {error && (
        <div className="admin-card" style={{ borderColor: "#b91c1c", color: "#b91c1c", marginBottom: 16, fontSize: 13 }}>
          {error}
        </div>
      )}
      {notice && (
        <div className="admin-card" style={{ borderColor: "var(--gold)", color: "var(--gold-dark)", marginBottom: 16, fontSize: 13 }}>
          {notice}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "var(--admin-columns, 340px 1fr)", gap: 20, alignItems: "start" }}>
        <form onSubmit={createStaff} className="admin-card" style={{ display: "grid", gap: 12 }}>
          <h2 style={{ margin: 0 }}>Invite / Create Staff</h2>
          <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
            Full Name
            <input
              className="admin-input"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ananya Sharma"
            />
          </label>
          <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
            Work Email
            <input
              type="email"
              className="admin-input"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ananya@corporateworldnews.com"
            />
          </label>
          <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
            Initial Password (min 8 chars)
            <input
              type="password"
              className="admin-input"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <label style={{ fontSize: 12, display: "grid", gap: 4 }}>
            RBAC Role
            <select className="admin-select" value={role} onChange={(e) => setRole(e.target.value)}>
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="gold-button" disabled={busy} style={{ justifyContent: "center" }}>
            <Plus size={14} /> {busy ? "Creating…" : "Create Staff Account"}
          </button>
        </form>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Staff Member</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last Login</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.name}</strong>
                    <div style={{ fontSize: 11, color: "#777" }}>{u.email}</div>
                  </td>
                  <td>
                    <select
                      className="admin-select"
                      style={{ fontSize: 12, padding: "4px 8px" }}
                      value={u.role}
                      onChange={(e) => void updateRole(u.id, e.target.value)}
                    >
                      {ROLES.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <span className="format-badge" style={{ color: u.isActive ? "#15803d" : "#b91c1c" }}>
                      {u.isActive ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td style={{ fontSize: 11, color: "#777" }}>
                    {u.lastLoginAt
                      ? new Date(u.lastLoginAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })
                      : "Never"}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="outline-button"
                        style={{ fontSize: 11, padding: "4px 8px" }}
                        onClick={() => void resetPassword(u)}
                        title="Reset password"
                      >
                        <KeyRound size={12} /> Reset
                      </button>
                      <button
                        type="button"
                        className="outline-button"
                        style={{ fontSize: 11, padding: "4px 8px" }}
                        onClick={() => void toggleActive(u)}
                        title={u.isActive ? "Deactivate user" : "Activate user"}
                      >
                        {u.isActive ? <UserX size={12} /> : <UserCheck size={12} />}
                        {u.isActive ? "Disable" : "Enable"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
