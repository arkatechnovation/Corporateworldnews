"use client";

import { ADMIN_MODULES, type AdminModule } from "@/lib/admin-access";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

const ROLES = [
  { value: "reporter", label: "Reporter", help: "Write drafts and submit stories for review." },
  { value: "market_ops", label: "Market operator", help: "Maintain market prices and write drafts." },
  { value: "editor", label: "Editor", help: "Review and publish stories and manage news content." },
  { value: "managing_editor", label: "Managing editor", help: "Manage publishing and market operations." },
  { value: "super_admin", label: "Administrator", help: "Full access, including staff accounts and permissions." },
];
type StaffRow = { id: number; name: string; email: string; role: string; isActive: boolean; lastLoginAt: string | null; menuAccess: string[] | null };
const EMPTY = { name: "", email: "", password: "", role: "reporter", isActive: true, menuAccess: null as AdminModule[] | null };

export default function TeamPage() {
  const router = useRouter();
  const [users, setUsers] = useState<StaffRow[]>([]);
  const [currentUserId, setCurrentUserId] = useState<number>();
  const [editingId, setEditingId] = useState<number>();
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/team", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load staff accounts.");
      setAllowed(true);
      setUsers(data.users);
      setCurrentUserId(data.currentUserId);
    } catch (err) { setMessage(err instanceof Error ? err.message : "Could not load staff accounts."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/team", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, id: editingId, password: form.password || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save staff account.");
      setForm(EMPTY);
      setEditingId(undefined);
      await load();
      setMessage("Staff account saved.");
      router.refresh();
    } catch (err) { setMessage(err instanceof Error ? err.message : "Could not save staff account."); }
    finally { setBusy(false); }
  }

  return <div>
    <div className="admin-header"><div><span className="eyebrow">ADMINISTRATION</span><h1>Team & Permissions</h1><p>Add staff, choose what they can manage, and turn off access when someone leaves.</p></div></div>
    {message && <p className="admin-card" role="status">{message}</p>}
    {loading ? <p role="status">Loading staff accounts...</p> : allowed && <>
      <div className="admin-card">
        <h2>{editingId ? "Edit staff account" : "Add staff member"}</h2>
        <form onSubmit={save} className="admin-team-form">
          <label>Name<input className="admin-input" required minLength={2} maxLength={120} autoComplete="name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
          <label>Email<input className="admin-input" type="email" required maxLength={254} autoComplete="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
          <label>{editingId ? "New password (leave blank to keep current)" : "Password (at least 12 characters)"}<input className="admin-input" type="password" required={!editingId} minLength={12} maxLength={128} autoComplete="new-password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label>
          <label>Role<select className="admin-select" disabled={editingId === currentUserId} value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>{ROLES.map(role => <option key={role.value} value={role.value}>{role.label}</option>)}</select><small>{ROLES.find(role => role.value === form.role)?.help}</small></label>
          <label><input type="checkbox" disabled={editingId === currentUserId} checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} /> Account enabled</label>
          <fieldset className="admin-menu-permissions">
            <legend>Sidebar menu access</legend>
            <p>Select the pages this person can open. Their role still controls actions such as publishing. Administrators always have full access.</p>
            <label><input type="checkbox" disabled={form.role === "super_admin"} checked={form.menuAccess === null || form.role === "super_admin"} onChange={e => setForm({ ...form, menuAccess: e.target.checked ? null : [] })} /> All available menus</label>
            <div className="admin-menu-options">
              {ADMIN_MODULES.map(item => <label key={item.id}><input type="checkbox" disabled={form.role === "super_admin" || item.id === "team"} checked={form.role === "super_admin" || (item.id !== "team" && (form.menuAccess === null || form.menuAccess.includes(item.id)))} onChange={e => {
                const current = form.menuAccess ?? ADMIN_MODULES.filter(module => module.id !== "team").map(module => module.id);
                setForm({ ...form, menuAccess: e.target.checked ? [...current, item.id] : current.filter(id => id !== item.id) });
              }} /> {item.label}{item.id === "team" ? " (administrators only)" : ""}</label>)}
            </div>
            {form.role !== "super_admin" && form.menuAccess?.length === 0 && <p>This person will have no admin pages until you enable a menu.</p>}
          </fieldset>
          <div className="admin-form-actions"><button className="gold-button" disabled={busy} type="submit">{busy ? "Saving..." : editingId ? "Save changes" : "Add staff member"}</button>{editingId && <button className="outline-button" type="button" disabled={busy} onClick={() => { setEditingId(undefined); setForm(EMPTY); }}>Cancel</button>}</div>
        </form>
      </div>
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Access</th><th>Menus</th><th>Last login (IST)</th><th>Action</th></tr></thead><tbody>
        {users.map(user => <tr key={user.id}><td>{user.name}{user.id === currentUserId ? " (you)" : ""}</td><td>{user.email}</td><td>{ROLES.find(role => role.value === user.role)?.label || user.role}</td><td>{user.isActive ? "Enabled" : "Disabled"}</td><td>{user.role === "super_admin" || user.menuAccess === null ? "All available menus" : ADMIN_MODULES.filter(item => user.menuAccess?.includes(item.id) && item.id !== "team").map(item => item.label).join(", ") || "No menus"}</td><td>{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "Never"}</td><td><button className="outline-button" disabled={busy} onClick={() => { setEditingId(user.id); setForm({ name: user.name, email: user.email, role: user.role, isActive: user.isActive, password: "", menuAccess: user.menuAccess as AdminModule[] | null }); }}>Edit</button></td></tr>)}
      </tbody></table></div>
    </>}
  </div>;
}
