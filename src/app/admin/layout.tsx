import type { ReactNode } from "react";
import { getStaffSession } from "@/lib/auth";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getStaffSession();
  return <AdminShell user={session}>{children}</AdminShell>;
}
