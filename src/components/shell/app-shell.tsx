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

type WaitingCounts = Record<NonNullable<NavItem["waiting"]>, number>;

/** How much work waits behind a link. */
function Count({ n, className }: { n?: number; className?: string }) {
  if (!n) return null;
  return <span className={cn("rounded-full bg-highlight px-1.5 text-center text-xs font-bold leading-5 tabular-nums text-black", className)}>{n > 99 ? "99+" : n}</span>;
}

function SideNav({ items, label, pathname, waiting, onNavigate }: { items: NavItem[]; label: (item: NavItem) => string; pathname: string; waiting?: WaitingCounts; onNavigate?: () => void }) {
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
            <span className="flex-1">{label(item)}</span>
            {item.waiting && <Count n={waiting?.[item.waiting]} className="min-w-6" />}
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
 * (teachers have more sections: the rest are in a slide-out menu).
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
  admin?: { nav: Record<string, string>; teacher: string; openMenu: string; menu: string; waiting: WaitingCounts };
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
          <SideNav items={items} label={label} pathname={pathname} waiting={admin?.waiting} />
        </div>
        <Button variant="ghost" className="justify-start text-muted-foreground" onClick={() => void signOut("/")}>
          <LogOut /> {t.nav.logout}
        </Button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-background/85 px-4 backdrop-blur sm:px-6 lg:h-16">
          <div className="flex min-w-0 flex-1 items-center gap-2">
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

        <main className={cn("flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8", "pb-24 lg:pb-8")}>
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>

        <nav className={cn("fixed inset-x-0 bottom-0 z-30 grid border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden", area === "admin" ? "grid-cols-5" : "grid-cols-4")}>
            {(area === "admin" ? items.filter((i) => i.exact || i.tab) : items).map((item) => {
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
                  <span className="relative">
                    <item.icon className="size-5" />
                    {item.waiting && <Count n={admin?.waiting[item.waiting]} className="absolute -top-2 left-3 min-w-5" />}
                  </span>
                  {area === "admin" && item.exact ? t.nav.home : label(item)}
                </Link>
              );
            })}
            {area === "admin" && (
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger aria-label={admin?.openMenu} className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground">
                  <Menu className="size-5" /> {admin?.menu}
                </SheetTrigger>
                <SheetContent side="left" className="w-72 overflow-y-auto px-4 py-5">
                  <SheetTitle className="sr-only">{admin?.menu}</SheetTitle>
                  <Logo name={siteName} href={home} className="px-2" />
                  <div className="mt-6">
                    <SideNav items={items} label={label} pathname={pathname} waiting={admin?.waiting} onNavigate={() => setOpen(false)} />
                  </div>
                </SheetContent>
              </Sheet>
            )}
        </nav>
      </div>
    </div>
  );
}
