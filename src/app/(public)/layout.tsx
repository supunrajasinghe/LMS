import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { I18nProvider } from "@/lib/i18n/client";
import { getLang } from "@/lib/i18n/server";

export default async function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <I18nProvider lang={await getLang()}>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </I18nProvider>
  );
}
