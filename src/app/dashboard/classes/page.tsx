import { CheckCircle2, ChevronDown, ChevronRight, Clock, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Files, Lessons } from "@/components/dashboard/materials";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import { givenMaterials, studentClasses, type ClassBatch, type MonthTile } from "@/lib/classes/queries";
import type { Dict, Lang } from "@/lib/i18n";
import { getLang, getSiteT, getT } from "@/lib/i18n/server";
import { currentMonth, formatLkr, monthLabel, payableMonths } from "@/lib/months";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).titles.classes };
}

/** One month: green is open, amber waits for the teacher, plain is locked. This month's is a wide one on top. */
function Tile({ batchId, tile, payable, now = false, t, lang }: { batchId: string; tile: MonthTile; payable: boolean; now?: boolean; t: Dict; lang: Lang }) {
  const active = tile.status === "ACTIVE";
  const waiting = tile.status === "PENDING";
  const Icon = active ? CheckCircle2 : waiting ? Clock : Lock;
  const href = active ? `/dashboard/classes/${batchId}/${tile.month}` : !waiting && payable ? `/dashboard/payments?batch=${batchId}&month=${tile.month}` : null;
  const status = active ? t.status.ACTIVE : waiting ? t.status.PENDING : payable ? t.classes.payToUnlock : t.classes.locked;
  const label = monthLabel(tile.month, now ? "long" : "short", lang);
  const detail = <>{tile.items > 0 && `${t.common.items(tile.items)} · `}<span className={cn(!active && !waiting && payable && "font-medium text-primary")}>{status}</span></>;
  const icon = <Icon className={cn("shrink-0", now ? "size-5.5" : "size-4", active ? "text-success" : waiting ? "text-highlight-foreground" : "text-muted-foreground")} />;
  const box = cn(
    "block h-full rounded-xl border p-3 transition",
    now && "sm:p-3.5",
    active ? "border-success/40 bg-success/10" : waiting ? "border-highlight/50 bg-highlight/10" : "bg-background",
    href && (active ? "hover:border-success" : "hover:border-primary/50"),
  );
  const body = now ? (
    <span className="flex items-center gap-3">
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted-foreground">{t.home.thisMonth}</span>
        <span className="block font-semibold">{label}</span>
        <span className="block text-xs text-muted-foreground">{detail}</span>
      </span>
      {href && <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}
    </span>
  ) : (
    <>
      <span className="flex items-center justify-between gap-2"><span className="font-semibold">{label}</span>{icon}</span>
      <span className="mt-1 block break-words text-xs text-muted-foreground">{detail}</span>
    </>
  );
  return href ? <Link href={href} className={box}>{body}</Link> : <div className={box}>{body}</div>;
}

const openMonths = (b: ClassBatch) => b.months.filter((m) => m.status === "ACTIVE").length;

export default async function ClassesPage() {
  const user = await requireRole("STUDENT", "/dashboard/classes");
  const [batches, given, t, lang] = await Promise.all([studentClasses(user.id, user.examYear), givenMaterials(user.id), getT(), getLang()]);
  const lessons = given.filter((m) => m.type === "VIDEO");
  const files = given.filter((m) => m.type !== "VIDEO");
  const payable = new Set(payableMonths());
  const mine = batches.filter((b) => b.mine).sort((a, b) => openMonths(b) - openMonths(a));
  const others = batches.filter((b) => !b.mine);
  const now = currentMonth();

  const head = (b: ClassBatch) => (
    <span className="block min-w-0 flex-1">
      <span className="block text-lg font-semibold leading-snug [&:lang(si)]:leading-normal">{b.title}</span>
      <span className="mt-0.5 block text-sm text-muted-foreground">{t.common.alYear(b.examYear)} · {t.classes.perMonth(formatLkr(b.monthlyFee))}</span>
    </span>
  );
  const months = (b: ClassBatch) => {
    const current = b.months.find((m) => m.month === now);
    const open = openMonths(b);
    const tile = (m: MonthTile, isNow = false) => <Tile batchId={b.id} tile={m} payable={payable.has(m.month)} now={isNow} t={t} lang={lang} />;
    return (
      <div className="mt-3 space-y-3">
        {open > 0 && (
          <div>
            <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-success" style={{ width: `${(open / b.months.length) * 100}%` }} /></div>
            <p className="mt-1.5 text-xs text-muted-foreground">{t.classes.monthsOpen(open, b.months.length)}</p>
          </div>
        )}
        {current && tile(current, true)}
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {b.months.filter((m) => m !== current).map((m) => <li key={m.month}>{tile(m)}</li>)}
        </ul>
      </div>
    );
  };

  return (
    <>
      <PageHeader title={t.classes.title} description={t.classes.description} />
      {batches.length === 0 && given.length === 0 && (
        <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">{t.classes.none}</p>
      )}
      {given.length > 0 && (
        <section className="mb-8">
          <h2 className="text-lg font-semibold">{t.classes.given}</h2>
          <p className="mb-3 text-sm text-muted-foreground">{t.classes.givenHint}</p>
          <div className="space-y-4">
            {files.length > 0 && <Files files={files} />}
            {lessons.length > 0 && <Lessons lessons={lessons} />}
          </div>
        </section>
      )}
      <div className="space-y-4">
        {mine.map((b) => (
          <section key={b.id} className="rounded-2xl border bg-card p-4 sm:p-5">
            <h2>{head(b)}</h2>
            {months(b)}
          </section>
        ))}
      </div>
      {others.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2.5 text-lg font-semibold">{t.classes.others}</h2>
          {/* Closed until tapped: name and price only. */}
          <div className="space-y-3">
            {others.map((b) => (
              <details key={b.id} className="group rounded-2xl border bg-card p-4 sm:p-5">
                <summary className="flex cursor-pointer list-none items-start gap-3 rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                  {head(b)}
                  <ChevronDown className="mt-1 size-5 shrink-0 text-muted-foreground transition group-open:rotate-180" />
                </summary>
                {months(b)}
              </details>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
