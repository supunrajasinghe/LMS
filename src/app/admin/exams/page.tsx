import { ClipboardList, ListChecks, PenLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExamRowActions } from "@/components/admin/exam-row-actions";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { audienceLabel } from "@/lib/audience";
import { listAdminExams } from "@/lib/exams/admin-queries";
import { EXAM_TYPE_LABELS } from "@/lib/exams/constants";
import { dateTimeLabel } from "@/lib/months";
import { cn } from "@/lib/utils";
import { getTr } from "@/lib/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Exams") });

export default async function AdminExamsPage() {
  const tr = await getTr();
  await requireRole("ADMIN", "/admin/exams");
  const exams = await listAdminExams();
  const results = (e: (typeof exams)[number]) => (e.type === "SHEET" || e.hasWritten) && e.averagePercent !== null;
  return (
    <>
      <PageHeader title={tr("Exams")} description={tr("Choice questions are marked automatically; written answers come to Marking.")}>
        <div className="grid gap-2 sm:flex sm:flex-wrap">
          <Button asChild><Link href="/admin/exams/new?type=MCQ"><PenLine /> {tr("New MCQ")}</Link></Button>
          <Button variant="outline" asChild><Link href="/admin/exams/new?type=ESSAY"><ClipboardList /> {tr("New essay paper")}</Link></Button>
          <Button variant="outline" asChild><Link href="/admin/exams/new?type=SHEET"><ListChecks /> {tr("New answer sheet")}</Link></Button>
        </div>
      </PageHeader>
      {exams.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">{tr("No exams yet.")}</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {exams.map((e) => (
            <li key={e.id} className="flex items-center gap-2 py-3 pl-4 pr-2">
              <div className="min-w-0 flex-1">
                <div className={cn(!e.isPublished && "opacity-60")}>
                  <Link href={`/admin/exams/${e.id}`} aria-label={tr("Edit {title}", { title: e.title })} className="font-medium leading-snug hover:underline">{e.title}</Link>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {[
                      ...(e.type === "ESSAY" ? [tr("Essay"), tr("{n} marks", { n: e.totalMarks })] : [tr(EXAM_TYPE_LABELS[e.type]), tr("{n} Q", { n: e.questionCount }), tr("{n} min", { n: e.durationMinutes })]),
                      e.visibility === "PUBLIC" ? tr("Free") : audienceLabel(e, tr),
                      !e.isPublished && tr("draft"),
                    ].filter(Boolean).join(" · ")}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {[
                      e.opensAt && e.closesAt && tr("{from} to {to}", { from: dateTimeLabel(e.opensAt, tr.lang), to: dateTimeLabel(e.closesAt, tr.lang) }),
                      tr(e.attempts === 1 ? "{n} attempt" : "{n} attempts", { n: e.attempts }),
                      e.averagePercent !== null && tr("avg {n}%", { n: e.averagePercent }),
                    ].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {(e.missingKey > 0 || e.toMark > 0 || results(e)) && (
                  <p className="mt-2 flex flex-wrap gap-2 text-sm font-medium">
                    {e.missingKey > 0 && <Link href={`/admin/exams/${e.id}`} className="rounded-lg bg-destructive/10 px-2.5 py-1.5 text-destructive hover:bg-destructive/15">{tr("answer key not complete")}</Link>}
                    {e.toMark > 0 && <Link href={`/admin/submissions?exam=${e.id}`} className="rounded-lg bg-highlight/20 px-2.5 py-1.5 text-highlight-foreground hover:bg-highlight/30">{tr("{n} to mark", { n: e.toMark })}</Link>}
                    {results(e) && <Link href={`/admin/submissions?status=GRADED&exam=${e.id}`} className="rounded-lg bg-primary/10 px-2.5 py-1.5 text-primary hover:bg-primary/15">{tr("results")}</Link>}
                  </p>
                )}
              </div>
              <ExamRowActions id={e.id} title={e.title} isPublished={e.isPublished} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
