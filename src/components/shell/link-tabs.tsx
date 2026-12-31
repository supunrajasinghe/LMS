import Link from "next/link";
import { cn } from "@/lib/utils";

export type LinkTab = { href: string; label: string; active: boolean; count?: number };

/** The parts of one page, as links. The same look as the student's Exams tabs. */
export function LinkTabs({ label, tabs }: { label: string; tabs: LinkTab[] }) {
  return (
    <nav aria-label={label} className="mb-5 flex rounded-xl bg-muted p-1 sm:w-fit">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          scroll={false}
          className={cn(
            "flex min-h-11 min-w-0 flex-auto items-center justify-center gap-1 rounded-lg px-1.5 text-center text-sm font-medium leading-tight transition-colors max-sm:[&:lang(si)]:text-[0.78rem] sm:min-w-32 sm:whitespace-nowrap sm:px-4",
            t.active ? "border bg-card shadow-xs" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <span>{t.label}{t.count ? <span className="tabular-nums"> ({t.count})</span> : null}</span>
        </Link>
      ))}
    </nav>
  );
}
