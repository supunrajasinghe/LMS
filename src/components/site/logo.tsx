import Link from "next/link";
import { splitSiteName } from "@/lib/site";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 6.5 12 3l8 3.5-8 3.5-8-3.5Z" strokeLinejoin="round" />
        <path d="M7 8.5v5c0 1.4 2.2 3 5 3s5-1.6 5-3v-5" strokeLinecap="round" />
        <path d="M20 6.5V12" strokeLinecap="round" />
        <circle cx="20" cy="14" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    </span>
  );
}

export function Logo({ name, href = "/", className }: { name: string; href?: string; className?: string }) {
  return (
    <Link href={href} aria-label={name} className={cn("flex min-w-0 items-center gap-2.5 font-semibold tracking-tight", className)}>
      <LogoMark className="shrink-0" />
      <NameLines name={name} />
    </Link>
  );
}

/** Short name large; anything after a dash on a smaller second line. */
function NameLines({ name }: { name: string }) {
  const { short, rest } = splitSiteName(name);
  if (!rest) return <span className="truncate text-[1.05rem]">{short}</span>;
  return (
    <span className="flex min-w-0 flex-col leading-tight">
      <span className="truncate text-[1.05rem]">{short}</span>
      <span className="truncate text-[0.7rem] font-medium tracking-normal opacity-70">{rest}</span>
    </span>
  );
}
