import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { canAccessAdminPath, firstAdminPath } from "@/lib/admin-access";
import { getStaffSession } from "@/lib/auth";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getStaffSession();
  const pathname = (await headers()).get("x-admin-path");
  if (session && pathname && pathname !== "/admin/login" && !canAccessAdminPath(session, pathname)) {
    const first = firstAdminPath(session);
    if (first) redirect(first);
  }
  return <AdminShell user={session}>{children}</AdminShell>;
}
