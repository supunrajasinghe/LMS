import type { Metadata } from "next";
import { AppShell } from "@/components/shell/app-shell";
import { ADMIN_NAV } from "@/components/shell/nav";
import { adminWaiting } from "@/lib/admin-waiting";
import { AdminI18nProvider } from "@/lib/i18n/admin-client";
import { getTr } from "@/lib/i18n/server";
import { getSite } from "@/lib/settings/site";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const tr = await getTr();
  const user = await requireRole("ADMIN", "/admin");
  const waiting = await adminWaiting();
  return (
    <AdminI18nProvider lang={tr.lang}>
      <AppShell siteName={(await getSite()).name} area="admin" user={{ name: user.name, subtitle: tr("Teacher") }} admin={{ nav: Object.fromEntries(ADMIN_NAV.map((n) => [n.href, tr(n.label)])), teacher: tr("Teacher"), openMenu: tr("Open menu"), menu: tr("Menu"), waiting }}>
        {children}
      </AppShell>
    </AdminI18nProvider>
  );
}
