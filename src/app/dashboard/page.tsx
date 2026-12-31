import { BookOpen, ChevronRight, CreditCard } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { StudentAnnouncements } from "@/components/dashboard/announcements";
import { NextUp } from "@/components/dashboard/next-up";
import { ExamList } from "@/components/exams/exam-list";
import { StatusBadge } from "@/components/payments/status-badge";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { formatMobile, isPlaceholderEmail } from "@/lib/auth/fields";
import { requireRole } from "@/lib/auth/session";
import { getLang, getSiteT, getT } from "@/lib/i18n/server";
import { monthLabel } from "@/lib/months";
import { studentHome } from "@/lib/student-home";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).titles.home };
}

function Section({ title, href, seeAll, className, children }: { title: string; href?: string; seeAll?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={className}>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {href && <Link href={href} className="shrink-0 text-sm font-medium text-primary underline-offset-4 hover:underline">{seeAll}</Link>}
      </div>
      {children}
    </section>
  );
}

export default async function StudentHome() {
  const user = await requireRole("STUDENT", "/dashboard");
  const [t, lang, home] = await Promise.all([getT(), getLang(), studentHome(user)]);
  const h = t.home;
  const { stats, cards, month, toDo, results, announcements } = home;
  // A paper that only opens later is not the next thing to do.
  const next = toDo.find((e) => e.state !== "NOT_OPEN");
  const rest = toDo.filter((e) => e !== next).slice(0, 3);
  const figures = [
    [h.examsToDo, stats.toDo],
    [h.activeCards, stats.activeThisMonth],
    [h.averageScore, stats.averagePercent === null ? t.common.none : `${stats.averagePercent}%`],
  ];
  const details = [
    [h.mobile, formatMobile(user.phoneNumber)],
    [h.email, isPlaceholderEmail(user.email) ? "" : user.email],
    [h.school, user.school],
    [h.district, user.district],
    [h.alYear, user.examYear],
  ];
  return (
    <>
      <PageHeader title={h.greeting(user.name.split(" ")[0])} description={h.intro} />
      {/* Two columns on a laptop. On a phone they join into one, in the app's order (order-*). */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
          <div className="order-1 space-y-3">
            <NextUp exam={next} />
            <dl className="grid grid-cols-3 divide-x rounded-2xl border bg-card py-3.5 text-center">
              {figures.map(([label, value]) => (
                <div key={label} className="flex min-w-0 flex-col-reverse justify-end px-2">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="text-2xl font-bold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          {stats.activeThisMonth === 0 && !cards.some((c) => c.status === "PENDING") && (
            <section className="order-2 flex flex-col items-start justify-between gap-4 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center sm:p-5">
              <div>
                <h2 className="font-semibold">{h.activateTitle}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">{h.activateBody}</p>
              </div>
              <Button asChild className="h-11 w-full sm:w-auto">
                <Link href="/dashboard/payments"><CreditCard /> {h.goToPayments}</Link>
              </Button>
            </section>
          )}
          {rest.length > 0 && <Section title={t.exams.todo} href="/dashboard/exams" seeAll={h.seeAll} className="order-4"><ExamList exams={rest} /></Section>}
          {results.length > 0 && <Section title={h.latestMarks} href="/dashboard/exams?tab=results" seeAll={h.seeAll} className="order-6"><ExamList exams={results} /></Section>}
        </div>

        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
          {announcements.length > 0 && <Section title={h.announcements} className="order-3"><StudentAnnouncements posts={announcements} /></Section>}
          {cards.length > 0 && (
            <Section title={h.monthCards} className="order-5">
              <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
                {cards.map((c) => (
                  <li key={c.batchId}>
                    <Link href={`/dashboard/classes/${c.batchId}/${month}`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50">
                      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", c.status === "ACTIVE" ? "bg-success/15 text-success" : "bg-muted text-muted-foreground")}><BookOpen className="size-5" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium leading-snug [&:lang(si)]:leading-normal">{c.title}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><StatusBadge status={c.status} /> {monthLabel(month, "long", lang)}</p>
                      </div>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Section title={h.details} className="order-7">
            <div className="rounded-2xl border bg-card p-4 text-sm sm:p-5">
              <p className="text-xs text-muted-foreground">{h.studentCode}</p>
              <p className="font-mono text-xl font-semibold tracking-wide">{user.studentCode ?? "—"}</p>
              <p className="mt-1 text-xs text-muted-foreground">{h.studentCodeHint}</p>
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-t pt-4">
                {details.map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="min-w-0 break-words font-medium">{value || "—"}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Section>
        </div>
      </div>
    </>
  );
}
