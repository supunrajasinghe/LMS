import type { Metadata } from "next";
import { AppShell } from "@/components/shell/app-shell";
import { getSite } from "@/lib/settings/site";
import { requireRole } from "@/lib/auth/session";
import { I18nProvider } from "@/lib/i18n/client";
import { getLang, getT } from "@/lib/i18n/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function StudentLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireRole("STUDENT", "/dashboard");
  const [lang, t, site] = await Promise.all([getLang(), getT(), getSite()]);
  return (
    <I18nProvider lang={lang}>
      <AppShell siteName={site.name} area="student" user={{ name: user.name, subtitle: user.studentCode ?? t.nav.student }}>
        {children}
      </AppShell>
    </I18nProvider>
  );
}
