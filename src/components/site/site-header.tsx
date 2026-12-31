import Link from "next/link";
import { LanguageSwitch } from "@/components/i18n/language-switch";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { homeFor } from "@/lib/auth/fields";
import { getSession } from "@/lib/auth/session";
import { getSiteT } from "@/lib/i18n/server";
import { getSite } from "@/lib/settings/site";
import { Logo } from "./logo";

export async function SiteHeader() {
  const [session, site, t] = await Promise.all([getSession(), getSite(), getSiteT()]);
  const links = [
    { href: "/#schedule", label: t.nav.classes },
    { href: "/#free-materials", label: t.nav.freeMaterials },
    { href: "/materials", label: t.nav.archive },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo name={site.name} />
        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <Button key={l.href} variant="ghost" size="sm" asChild>
              <Link href={l.href}>{l.label}</Link>
            </Button>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitch />
          {/* Phones have no room for it here: it is in the footer. */}
          <ThemeToggle className="hidden sm:grid" />
          {session ? (
            <Button asChild size="sm">
              <Link href={homeFor(session.user.role)}>
                {session.user.role === "ADMIN" ? t.nav.teacherArea : t.nav.myClasses}
              </Link>
            </Button>
          ) : (
            <>
              <Button variant="outline" size="sm" asChild>
                <Link href="/login">{t.nav.login}</Link>
              </Button>
              <Button size="sm" asChild className="hidden sm:inline-flex">
                <Link href="/register">{t.nav.register}</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
