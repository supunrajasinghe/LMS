import type { Metadata } from "next";
import { AppShell } from "@/components/shell/app-shell";
import { getSite } from "@/lib/settings/site";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireRole("ADMIN", "/admin");
  return (
    <AppShell siteName={(await getSite()).name} area="admin" user={{ name: user.name, subtitle: "Teacher" }}>
      {children}
    </AppShell>
  );
}
