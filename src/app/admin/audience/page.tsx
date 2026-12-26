"use client";

import { useEffect, useState } from "react";
import { Download, Save } from "lucide-react";

type SubscriberRow = { id: number; email: string; source: string; createdAt: string };
type MessageRow = { id: number; name: string; email: string; subject: string; message: string; status: string; createdAt: string };
type StaticPageRow = {
  slug: string;
  eyebrow: string;
  title: string;
  introduction: string;
  sections: Array<{ title: string; text: string }>;
};

export default function AdminAudiencePage() {
  const [tab, setTab] = useState<"subscribers" | "messages" | "pages">("subscribers");
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [pages, setPages] = useState<StaticPageRow[]>([]);
  const [selectedSlug, setSelectedSlug] = useState("about");
  const [savedNotice, setSavedNotice] = useState("");
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [inboxNotice, setInboxNotice] = useState("");

  async function load() {
    const res = await fetch("/api/admin/audience", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setSubscribers(data.subscribers || []);
      setMessages(data.messages || []);
      setPages(data.pages || []);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/audience", { cache: "no-store" });
      if (res.ok && active) {
        const data = await res.json();
        setSubscribers(data.subscribers || []);
        setMessages(data.messages || []);
        setPages(data.pages || []);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function updateMessageStatus(id: number, status: string) {
    await fetch("/api/admin/audience", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "message", id, status }),
    });
    await load();
  }

  async function resend(id: number) {
    setSendingId(id);
    setInboxNotice("");
    try {
      const response = await fetch("/api/admin/audience", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "resend", id }),
      });
      const result = await response.json();
      setInboxNotice(response.ok ? `Notification #${id} accepted by the mail server.` : result.error);
    } catch {
      setInboxNotice("Could not confirm delivery. Check the inbox before retrying.");
    } finally {
      setSendingId(null);
    }
  }

  const activePage = pages.find((p) => p.slug === selectedSlug);

  async function savePage(e: React.FormEvent) {
    e.preventDefault();
    if (!activePage) return;
    setSavedNotice("");
    const res = await fetch("/api/admin/audience", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "page", ...activePage }),
    });
    if (res.ok) setSavedNotice(`Updated /${activePage.slug} live!`);
  }

  async function exportCsv() {
    const res = await fetch("/api/admin/audience?export=subscribers");
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "subscribers.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="admin-header">
        <div>
          <span className="eyebrow">READERS & WEBSITE</span>
          <h1>Readers & Website Pages</h1>
          <p>View newsletter subscribers, review reader messages, and update your About and policy pages.</p>
        </div>
        <button
          type="button"
          className="outline-button"
          onClick={() => void exportCsv()}
        >
          <Download size={14} /> Export Subscribers CSV
        </button>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button
          className={tab === "subscribers" ? "gold-button" : "outline-button"}
          onClick={() => setTab("subscribers")}
        >
          Newsletter Subscribers ({subscribers.length})
        </button>
        <button
          className={tab === "messages" ? "gold-button" : "outline-button"}
          onClick={() => setTab("messages")}
        >
          Tips & Contact Inbox ({messages.length})
        </button>
        <button
          className={tab === "pages" ? "gold-button" : "outline-button"}
          onClick={() => setTab("pages")}
        >
          Website Pages ({pages.length})
        </button>
      </div>

      {tab === "subscribers" && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Source</th>
                <th>Subscribed At</th>
              </tr>
            </thead>
            <tbody>
              {subscribers.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.email}</strong></td>
                  <td><span className="format-badge">{s.source}</span></td>
                  <td style={{ color: "#777" }}>{new Date(s.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "messages" && (
        <div className="admin-table-wrap">
          {inboxNotice && <p role="status" style={{ padding: 12 }}>{inboxNotice}</p>}
          <table className="admin-table">
            <thead>
              <tr>
                <th>Sender</th>
                <th>Subject & Message</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((m) => (
                <tr key={m.id}>
                  <td>
                    <strong>{m.name}</strong>
                    <a href={`mailto:${encodeURIComponent(m.email).replace("%40", "@")}`} style={{ display: "block", fontSize: 12 }}>{m.email}</a>
                    <small>#{m.id} · {new Date(m.createdAt).toLocaleString()}</small>
                  </td>
                  <td>
                    <strong>{m.subject}</strong>
                    <p style={{ fontSize: 12, color: "#555", marginTop: 4 }}>{m.message}</p>
                  </td>
                  <td>
                    <select
                      className="admin-select"
                      value={m.status}
                      onChange={(e) => void updateMessageStatus(m.id, e.target.value)}
                    >
                      <option value="new">New</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="archived">Archived</option>
                    </select>
                    <button type="button" className="outline-button" disabled={sendingId !== null}
                      onClick={() => void resend(m.id)} style={{ marginTop: 8 }}>
                      {sendingId === m.id ? "Sending…" : "Resend notification"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "pages" && activePage && (
        <div className="admin-card">
          <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
            {pages.map((p) => (
              <button
                key={p.slug}
                type="button"
                className={selectedSlug === p.slug ? "gold-button" : "outline-button"}
                onClick={() => setSelectedSlug(p.slug)}
              >
                /{p.slug}
              </button>
            ))}
          </div>

          {savedNotice && <p style={{ color: "var(--gold-dark)", marginBottom: 10 }}>{savedNotice}</p>}

          <form onSubmit={savePage} style={{ display: "grid", gap: 10 }}>
            <input
              className="admin-input"
              value={activePage.eyebrow}
              onChange={(e) =>
                setPages((prev) =>
                  prev.map((p) => (p.slug === selectedSlug ? { ...p, eyebrow: e.target.value } : p))
                )
              }
            />
            <input
              className="admin-input"
              value={activePage.title}
              onChange={(e) =>
                setPages((prev) =>
                  prev.map((p) => (p.slug === selectedSlug ? { ...p, title: e.target.value } : p))
                )
              }
            />
            <textarea
              className="admin-textarea"
              rows={2}
              value={activePage.introduction}
              onChange={(e) =>
                setPages((prev) =>
                  prev.map((p) => (p.slug === selectedSlug ? { ...p, introduction: e.target.value } : p))
                )
              }
            />
            <button className="gold-button" type="submit" style={{ width: "max-content" }}>
              <Save size={14} /> Save /{activePage.slug}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
