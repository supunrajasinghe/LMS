import { ThemeToggle } from "@/components/theme/theme-toggle";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { homeFor } from "@/lib/auth/fields";
import { getSession } from "@/lib/auth/session";
import { getSite } from "@/lib/settings/site";
import { Logo } from "./logo";

const links = [
  { href: "/#schedule", label: "Classes" },
  { href: "/#free-materials", label: "Free materials" },
  { href: "/materials", label: "Archive" },
];

export async function SiteHeader() {
  const [session, site] = await Promise.all([getSession(), getSite()]);
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo name={site.name} />
        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Button key={l.href} variant="ghost" size="sm" asChild>
              <Link href={l.href}>{l.label}</Link>
            </Button>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {session ? (
            <Button asChild size="sm">
              <Link href={homeFor(session.user.role)}>
                {session.user.role === "ADMIN" ? "Teacher area" : "My classes"}
              </Link>
            </Button>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/login">Log in</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/register">Register</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
