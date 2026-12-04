"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  FileText,
  Zap,
  Radio,
  LayoutGrid,
  TrendingUp,
  Image as ImageIcon,
  Tags,
  Newspaper,
  Users,
  ShieldCheck,
  Search,
  ExternalLink,
  LogOut,
  Plus,
  Rss,
} from "lucide-react";
import type { StaffRole } from "@/lib/types";

type StaffUser = {
  id: number;
  name: string;
  email: string;
  role: StaffRole;
};

const NAV_ITEMS = [
  { href: "/admin", label: "Command Desk", icon: LayoutDashboard },
  { href: "/admin/articles", label: "Articles", icon: FileText },
  { href: "/admin/breaking", label: "Breaking Desk", icon: Zap },
  { href: "/admin/wire", label: "Open News Wire", icon: Rss },
  { href: "/admin/live", label: "Live Blogs", icon: Radio },
  { href: "/admin/frontpage", label: "Frontpage Slots", icon: LayoutGrid },
  { href: "/admin/markets", label: "Markets Terminal", icon: TrendingUp },
  { href: "/admin/media", label: "Media Library", icon: ImageIcon },
  { href: "/admin/taxonomy", label: "Authors & Tags", icon: Tags },
  { href: "/admin/epaper", label: "ePaper Builder", icon: Newspaper },
  { href: "/admin/audience", label: "Pages & Audience", icon: Users },
  { href: "/admin/audit", label: "Audit Log", icon: ShieldCheck },
];

const COMMANDS = [
  { label: "New Article Studio", href: "/admin/articles/new", hint: "Write & publish" },
  { label: "Post Breaking News Alert", href: "/admin/breaking", hint: "Live ticker" },
  { label: "Sync Open RSS Wire (RBI / Mint / Hindu)", href: "/admin/wire", hint: "Import releases" },
  { label: "Push Live Blog Update", href: "/admin/live", hint: "Minute-by-minute" },
  { label: "Curate Frontpage Slots", href: "/admin/frontpage", hint: "Hero & sections" },
  { label: "Update Markets Terminal", href: "/admin/markets", hint: "Nifty / Sensex / Movers" },
  { label: "Upload Media Asset", href: "/admin/media", hint: "Images & credits" },
  { label: "Build Today's ePaper", href: "/admin/epaper", hint: "Digital edition" },
  { label: "View Public Site", href: "/", hint: "Live frontpage" },
];

export function AdminShell({
  user,
  children,
}: {
  user: StaffUser | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
      if (e.key === "Escape") setCmdOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (pathname === "/admin/login" || !user) {
    return <>{children}</>;
  }

  const filteredCommands = COMMANDS.filter((c) =>
    c.label.toLowerCase().includes(cmdQuery.toLowerCase())
  );

  async function signOut() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-logo">
          <strong>Corporate News</strong>
          <span>NEWSROOM TERMINAL</span>
        </div>

        <nav className="admin-nav" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={isActive ? "active" : ""}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="admin-sidebar-foot">
          <div>
            <strong style={{ color: "#fff", display: "block" }}>{user.name}</strong>
            <span style={{ textTransform: "uppercase", fontSize: 9, letterSpacing: "0.08em", color: "var(--gold)" }}>
              {user.role.replace("_", " ")}
            </span>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <Link
              href="/"
              target="_blank"
              style={{
                flex: 1,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 5,
                padding: "6px 8px",
                border: "1px solid #333",
                color: "#ddd",
              }}
            >
              Live Site <ExternalLink size={12} />
            </Link>
            <button
              type="button"
              onClick={signOut}
              title="Sign out"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "6px 8px",
                border: "1px solid #333",
                color: "#ddd",
              }}
            >
              <LogOut size={13} />
            </button>
          </div>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-cmd-btn"
            onClick={() => setCmdOpen(true)}
          >
            <Search size={14} />
            <span>Quick newsroom jump…</span>
            <kbd>⌘K</kbd>
          </button>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <Link href="/admin/breaking" className="outline-button" style={{ padding: "6px 12px", fontSize: 12 }}>
              <Zap size={13} /> Breaking Alert
            </Link>
            <Link href="/admin/articles/new" className="gold-button" style={{ minHeight: 34, padding: "6px 14px", fontSize: 12 }}>
              <Plus size={14} /> New Story
            </Link>
          </div>
        </header>

        <main className="admin-content">{children}</main>
      </div>

      {cmdOpen && (
        <div className="dialog-backdrop" onClick={() => setCmdOpen(false)}>
          <div
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Newsroom Command Palette"
            onClick={(e) => e.stopPropagation()}
            style={{ padding: 22 }}
          >
            <div className="search-field">
              <Search size={18} />
              <input
                autoFocus
                placeholder="Type a newsroom action…"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
              />
            </div>
            <div className="search-suggestions" style={{ margin: "14px 0 0" }}>
              {filteredCommands.map((cmd) => (
                <Link
                  key={cmd.href}
                  href={cmd.href}
                  onClick={() => {
                    setCmdOpen(false);
                    setCmdQuery("");
                  }}
                >
                  <span>{cmd.hint}</span>
                  <strong>{cmd.label}</strong>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
