"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, createContext, useContext, useEffect, useState, type ReactNode } from "react";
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
  BarChart3,
  UserCog,
  Film,
} from "lucide-react";
import { canAccessAdminPath, firstAdminPath } from "@/lib/admin-access";
import type { StaffRole } from "@/lib/types";

type StaffUser = {
  id: number;
  name: string;
  email: string;
  role: StaffRole;
  menuAccess: string[] | null;
};

const AdminUserContext = createContext<StaffUser | null>(null);
export function useAdminUser() { return useContext(AdminUserContext); }

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/articles", label: "Articles", icon: FileText },
  { href: "/admin/breaking", label: "Breaking News", icon: Zap },
  { href: "/admin/wire", label: "News Sources", icon: Rss },
  { href: "/admin/automation", label: "Automation Engine", icon: Radio },
  { href: "/admin/live", label: "Live Blogs", icon: Radio },
  { href: "/admin/frontpage", label: "Homepage Layout", icon: LayoutGrid },
  { href: "/admin/markets", label: "Market Data", icon: TrendingUp },
  { href: "/admin/media", label: "Media Library", icon: ImageIcon },
  { href: "/admin/multimedia", label: "Video & Podcasts", icon: Film },
  { href: "/admin/taxonomy", label: "Categories, Authors & Tags", icon: Tags },
  { href: "/admin/epaper", label: "ePaper Editions", icon: Newspaper },
  { href: "/admin/audience", label: "Readers & Website Pages", icon: Users },
  { href: "/admin/analytics", label: "Analytics Dashboard", icon: BarChart3 },
  { href: "/admin/staff", label: "Staff & Roles", icon: UserCog },
  { href: "/admin/team", label: "Team & Permissions", icon: Users },
  { href: "/admin/audit", label: "Activity Log", icon: ShieldCheck },
];

const NAV_GROUPS: Record<string, string> = {
  "/admin": "Overview",
  "/admin/articles": "Write & Publish",
  "/admin/frontpage": "Website & Readers",
  "/admin/team": "Administration",
};

const COMMANDS = [
  { label: "Write an Article", href: "/admin/articles/new", hint: "Write & publish" },
  { label: "Post Breaking News Alert", href: "/admin/breaking", hint: "Live ticker" },
  { label: "Import News from Sources", href: "/admin/wire", hint: "Import releases" },
  { label: "Add a Live Blog Update", href: "/admin/live", hint: "Minute-by-minute" },
  { label: "Curate Homepage Layout", href: "/admin/frontpage", hint: "Hero & sections" },
  { label: "Update Market Data", href: "/admin/markets", hint: "Nifty / Sensex / Movers" },
  { label: "Add an Image", href: "/admin/media", hint: "Images & credits" },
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

  const filteredCommands = [...COMMANDS, ...NAV_ITEMS.filter(item => canAccessAdminPath(user, item.href)).filter(item => !COMMANDS.some(command => command.href === item.href)).map(item => ({ label: item.label, href: item.href, hint: "Open page" }))].filter(c => c.href === "/" || canAccessAdminPath(user, c.href)).filter((c) =>
    c.label.toLowerCase().includes(cmdQuery.toLowerCase())
  );

  async function signOut() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <AdminUserContext.Provider value={user}>
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-logo">
          <strong>Corporate News</strong>
          <span>ADMIN PORTAL</span>
        </div>

        <nav className="admin-nav" aria-label="Admin navigation">
          {NAV_ITEMS.filter(item => canAccessAdminPath(user, item.href)).map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Fragment key={item.href}>
              {NAV_GROUPS[item.href] && <span className="admin-nav-group">{NAV_GROUPS[item.href]}</span>}
              <Link
                aria-current={isActive ? "page" : undefined}
                href={item.href}
                className={isActive ? "active" : ""}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </Link>
              </Fragment>
            );
          })}
        </nav>

        <div className="admin-sidebar-foot">
          <div>
            <strong style={{ color: "#fff", display: "block" }}>{user.name}</strong>
            <span style={{ textTransform: "uppercase", fontSize: 9, letterSpacing: "0.08em", color: "var(--gold)" }}>
              {user.role.replaceAll("_", " ")}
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
            <span>Find a page...</span>
            <kbd>Ctrl K</kbd>
          </button>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            {canAccessAdminPath(user, "/admin/breaking") && <Link href="/admin/breaking" className="outline-button" style={{ padding: "6px 12px", fontSize: 12 }}>
              <Zap size={13} /> Breaking Alert
            </Link>}
            {canAccessAdminPath(user, "/admin/articles") && <Link href="/admin/articles/new" className="gold-button" style={{ minHeight: 34, padding: "6px 14px", fontSize: 12 }}>
              <Plus size={14} /> New Article
            </Link>}
          </div>
        </header>

        <main className="admin-content">{canAccessAdminPath(user, pathname) ? children : <div className="admin-card" role="alert"><h1>Access not available</h1><p>Your administrator has not enabled this page for your account.</p>{firstAdminPath(user) && <Link className="text-link" href={firstAdminPath(user)!}>Open an available page</Link>}</div>}</main>
      </div>

      {cmdOpen && (
        <div className="dialog-backdrop" onClick={() => setCmdOpen(false)}>
          <div
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Find an admin page"
            onClick={(e) => e.stopPropagation()}
            style={{ padding: 22 }}
          >
            <div className="search-field">
              <Search size={18} />
              <input
                autoFocus
                placeholder="Search admin pages..."
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
              />
            </div>
            <div className="search-suggestions" style={{ margin: "14px 0 0" }}>
              {!filteredCommands.length && <p>No pages match your search.</p>}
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
    </AdminUserContext.Provider>
  );
}
