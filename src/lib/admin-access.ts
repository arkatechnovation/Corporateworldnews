import type { StaffRole } from "@/lib/types";

export const ADMIN_MODULES = [
  { id: "dashboard", href: "/admin", label: "Dashboard" },
  { id: "articles", href: "/admin/articles", label: "Articles" },
  { id: "breaking", href: "/admin/breaking", label: "Breaking News" },
  { id: "wire", href: "/admin/wire", label: "News Sources" },
  { id: "automation", href: "/admin/automation", label: "Automation Engine" },
  { id: "live", href: "/admin/live", label: "Live Blogs" },
  { id: "frontpage", href: "/admin/frontpage", label: "Homepage Layout" },
  { id: "markets", href: "/admin/markets", label: "Market Data" },
  { id: "media", href: "/admin/media", label: "Media Library" },
  { id: "multimedia", href: "/admin/multimedia", label: "Video & Podcasts" },
  { id: "taxonomy", href: "/admin/taxonomy", label: "Categories, Authors & Tags" },
  { id: "epaper", href: "/admin/epaper", label: "ePaper Editions" },
  { id: "audience", href: "/admin/audience", label: "Readers & Website Pages" },
  { id: "team", href: "/admin/team", label: "Team & Permissions" },
  { id: "audit", href: "/admin/audit", label: "Activity Log" },
] as const;

export type AdminModule = (typeof ADMIN_MODULES)[number]["id"];
export type AdminAccessUser = { role: StaffRole; menuAccess: string[] | null };

export function canAccessModule(user: AdminAccessUser, module: AdminModule): boolean {
  if (user.role === "super_admin") return true;
  if (module === "team") return false;
  return user.menuAccess === null || user.menuAccess.includes(module);
}

export function moduleForPath(path: string): AdminModule | undefined {
  return ADMIN_MODULES.find(item => item.href === path || (item.href !== "/admin" && path.startsWith(item.href + "/")))?.id;
}

export function canAccessAdminPath(user: AdminAccessUser, path: string): boolean {
  const moduleId = moduleForPath(path);
  return moduleId !== undefined && canAccessModule(user, moduleId);
}

export function firstAdminPath(user: AdminAccessUser): string | undefined {
  return ADMIN_MODULES.find(item => canAccessModule(user, item.id))?.href;
}
