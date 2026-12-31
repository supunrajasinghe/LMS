import { ArrowRight, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExamFilter } from "@/components/admin/exam-filter";
import { LinkTabs } from "@/components/shell/link-tabs";
import { PageHeader } from "@/components/shell/page-header";
import { adminWaiting } from "@/lib/admin-waiting";
import { requireRole } from "@/lib/auth/session";
import { EXAM_TYPE_LABELS } from "@/lib/exams/constants";
import { percent } from "@/lib/exams/grading";
import { listMarkedExams, listMarking } from "@/lib/exams/marking";
import { getTr } from "@/lib/i18n/server";
import { dateTimeLabel, dayMonth } from "@/lib/months";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Marking") });

export default async function MarkingPage({ searchParams }: PageProps<"/admin/submissions">) {
  const tr = await getTr();
  await requireRole("ADMIN", "/admin/submissions");
  const sp = await searchParams;
  const status = sp.status === "GRADED" ? "GRADED" : "SUBMITTED";
  const examId = typeof sp.exam === "string" ? sp.exam : undefined;
  const [rows, exams, { toMark }] = await Promise.all([listMarking({ status, examId }), listMarkedExams(), adminWaiting()]);
  const href = (s: string, e?: string) => `/admin/submissions?status=${s}${e ? `&exam=${e}` : ""}`;
  // Without a filter, the waiting answers show as papers: a short list. Opening one shows its students.
  const byPaper = status === "SUBMITTED" && !examId;
  const papers = Map.groupBy(rows, (r) => r.examId);
  return (
    <>
      <PageHeader title={tr("Marking")} description={tr("Essay, structured and written answers, oldest first.")} />
      <LinkTabs
        label={tr("Marking")}
        tabs={[
          { href: href("SUBMITTED", examId), label: tr("To mark"), active: status === "SUBMITTED", count: toMark },
          { href: href("GRADED", examId), label: tr("Marked"), active: status === "GRADED" },
        ]}
      />
      {status === "SUBMITTED" && rows.length > 0 && (
        <Link href={`/admin/submissions/${rows[0].id}`} className="group mb-5 flex flex-col gap-4 rounded-2xl bg-hero p-5 text-hero-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:flex-row sm:items-center sm:justify-between">
          <span>
            <span className="block text-lg font-bold leading-snug">{tr("{n} to mark", { n: rows.length })}</span>
            {rows[0].submittedAt && <span className="block text-sm text-hero-foreground/80">{tr("Oldest: {date}", { date: dayMonth(rows[0].submittedAt, tr.lang) })}</span>}
          </span>
          <span className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-cta px-6 font-semibold text-cta-foreground transition group-hover:brightness-105">{tr("Start marking")} <ArrowRight className="size-4" /></span>
        </Link>
      )}
      <div className="mb-4 sm:w-80"><ExamFilter exams={exams} examId={examId} status={status} /></div>
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">{status === "SUBMITTED" ? tr("Nothing to mark. 🎉") : tr("Nothing marked yet.")}</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {byPaper
            ? [...papers.values()].map((p) => (
                <li key={p[0].examId}>
                  {/* One answer waiting: straight to it. */}
                  <Link href={p.length === 1 ? `/admin/submissions/${p[0].id}` : href(status, p[0].examId)} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium leading-snug">{p[0].examTitle}</span>
                      <span className="block text-sm text-muted-foreground">
                        {[tr(EXAM_TYPE_LABELS[p[0].examType]), p.length === 1 ? p[0].studentName : p[0].submittedAt && tr("Oldest: {date}", { date: dayMonth(p[0].submittedAt, tr.lang) })].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-lg bg-highlight/20 px-2.5 py-1 text-sm font-semibold tabular-nums text-highlight-foreground">{tr("{n} to mark", { n: p.length })}</span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))
            : rows.map((r) => (
                <li key={r.id}>
                  <Link href={`/admin/submissions/${r.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium leading-snug">{r.studentName}</span>
                      <span className="block text-sm text-muted-foreground">
                        {[!examId && r.examTitle, r.examType === "ESSAY" && (r.pdf ? "PDF" : tr(r.pages === 1 ? "{n} page" : "{n} pages", { n: r.pages })), r.submittedAt && dateTimeLabel(r.submittedAt, tr.lang), r.studentCode].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {r.status === "GRADED" && <span className="shrink-0 font-semibold tabular-nums">{r.score}/{r.totalMarks} · {percent(r.score, r.totalMarks)}%</span>}
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
        </ul>
      )}
    </>
  );
}
