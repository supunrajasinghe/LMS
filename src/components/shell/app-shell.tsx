"use client";

import { LogOut, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LanguageSwitch } from "@/components/i18n/language-switch";
import { Logo } from "@/components/site/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { signOut } from "@/lib/auth/client";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { ADMIN_NAV, isActive, STUDENT_NAV, type NavItem } from "./nav";

export type ShellUser = { name: string; subtitle: string };

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "?";
}

function SideNav({ items, label, pathname, onNavigate }: { items: NavItem[]; label: (item: NavItem) => string; pathname: string; onNavigate?: () => void }) {
  return (
    <nav className="space-y-1">
      {items.map((item) => {
        const active = isActive(item, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
              active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <item.icon className="size-[18px]" />
            {label(item)}
          </Link>
        );
      })}
    </nav>
  );
}

function UserMenu({ user }: { user: ShellUser }) {
  const t = useT();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-2 rounded-full p-0.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <Avatar className="size-9">
            <AvatarFallback className="bg-primary/10 text-sm font-medium text-primary">{initials(user.name)}</AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <p className="truncate font-medium">{user.name}</p>
          <p className="truncate text-xs font-normal text-muted-foreground">{user.subtitle}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut("/")}>
          <LogOut /> {t.nav.logout}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Signed-in shell. Desktop: sidebar. Mobile: top bar + bottom tab bar
 * (students) or a slide-out menu (admins, who have more sections).
 */
export function AppShell({
  siteName,
  area,
  user,
  admin,
  children,
}: {
  siteName: string;
  area: "student" | "admin";
  user: ShellUser;
  /** The teacher area's own words, in the chosen language: its text stays out of the student bundle (D-53). */
  admin?: { nav: Record<string, string>; teacher: string; openMenu: string; menu: string };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const items = area === "admin" ? ADMIN_NAV : STUDENT_NAV;
  const home = area === "admin" ? "/admin" : "/dashboard";
  const [open, setOpen] = useState(false);
  const t = useT();
  const label = (item: NavItem) => admin?.nav[item.href] ?? (item.key ? t.nav[item.key] : item.label);

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r bg-card px-4 py-5 lg:flex">
        <Logo name={siteName} href={home} className="px-2" />
        {area === "admin" && (
          <span className="mx-2 mt-3 w-fit rounded-md bg-highlight/20 px-2 py-0.5 text-xs font-medium text-highlight-foreground">{admin?.teacher}</span>
        )}
        <div className="mt-6 flex-1">
          <SideNav items={items} label={label} pathname={pathname} />
        </div>
        <Button variant="ghost" className="justify-start text-muted-foreground" onClick={() => void signOut("/")}>
          <LogOut /> {t.nav.logout}
        </Button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-background/85 px-4 backdrop-blur sm:px-6 lg:h-16">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {area === "admin" && (
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="lg:hidden" aria-label={admin?.openMenu}>
                    <Menu />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-72 px-4 py-5">
                  <SheetTitle className="sr-only">{admin?.menu}</SheetTitle>
                  <Logo name={siteName} href={home} className="px-2" />
                  <div className="mt-6">
                    <SideNav items={items} label={label} pathname={pathname} onNavigate={() => setOpen(false)} />
                  </div>
                </SheetContent>
              </Sheet>
            )}
            <div className="min-w-0 lg:hidden">
              <Logo name={siteName} href={home} />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <LanguageSwitch />
            <ThemeToggle />
            <UserMenu user={user} />
          </div>
        </header>

        <main className={cn("flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8", area === "student" && "pb-24 lg:pb-8")}>
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>

        {area === "student" && (
          <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
            {items.map((item) => {
              const active = isActive(item, pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <item.icon className="size-5" />
                  {label(item)}
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}
