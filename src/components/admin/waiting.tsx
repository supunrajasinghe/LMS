import { ArrowRight, CheckCircle2, ClipboardCheck, Receipt } from "lucide-react";
import Link from "next/link";
import { adminWaiting, oldestWaiting } from "@/lib/admin-waiting";
import { getTr } from "@/lib/i18n/server";
import { dayMonth } from "@/lib/months";
import { cn } from "@/lib/utils";

/** What the teacher has to do, before anything else on the home page. */
export async function Waiting() {
  const [tr, { slips, toMark }, oldest] = await Promise.all([getTr(), adminWaiting(), oldestWaiting()]);
  if (slips + toMark === 0) {
    return (
      <section className="flex items-center gap-3 rounded-2xl border bg-card p-4 sm:p-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-success/15 text-success"><CheckCircle2 className="size-5" /></span>
        <div>
          <h2 className="font-semibold">{tr("Nothing is waiting")}</h2>
          <p className="text-sm text-muted-foreground">{tr("New bank slips and answers show up here.")}</p>
        </div>
      </section>
    );
  }
  const work = [
    { href: "/admin/payments", icon: Receipt, n: slips, label: tr("Slips to approve"), action: tr("Check slips"), since: oldest.slip },
    { href: "/admin/submissions", icon: ClipboardCheck, n: toMark, label: tr("Answers to mark"), action: tr("Start marking"), since: oldest.answer },
  ].filter((w) => w.n > 0);
  return (
    <section className="rounded-2xl bg-hero p-4 text-hero-foreground sm:p-6">
      <h2 className="text-lg font-bold [&:lang(si)]:leading-normal">{tr("Waiting for you")}</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {work.map((w, i) => (
          <Link key={w.href} href={w.href} className="group flex flex-col rounded-xl bg-white/10 p-4 outline-none transition hover:bg-white/15 focus-visible:ring-[3px] focus-visible:ring-white/60">
            <span className="flex items-center gap-3">
              <span className="text-4xl font-bold tabular-nums">{w.n}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-snug">{w.label}</span>
                {w.since && <span className="block text-sm text-hero-foreground/80">{tr("Oldest: {date}", { date: dayMonth(w.since, tr.lang) })}</span>}
              </span>
              <w.icon aria-hidden className="size-7 shrink-0 opacity-60" />
            </span>
            <span className={cn("mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 font-semibold", i === 0 ? "bg-cta text-cta-foreground" : "border border-white/40")}>
              {w.action} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
