import { ClipboardList, ListChecks, PenLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExamRowActions } from "@/components/admin/exam-row-actions";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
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
  return (
    <>
      <PageHeader title={tr("Exams")} description={tr("Choice questions are marked automatically; written answers come to Marking.")}>
        <div className="flex flex-wrap gap-2">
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
            <li key={e.id} className={cn("flex items-center gap-3 px-4 py-3", !e.isPublished && "bg-muted/30")}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{e.title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge variant="secondary">{e.type === "ESSAY" ? `${tr("Essay")} · ${tr("{n} marks", { n: e.totalMarks })}` : `${tr(EXAM_TYPE_LABELS[e.type])} · ${tr("{n} Q", { n: e.questionCount })} · ${tr("{n} min", { n: e.durationMinutes })}`}</Badge>
                  {e.visibility === "PUBLIC" ? <Badge className="bg-highlight/25 text-highlight-foreground hover:bg-highlight/25">{tr("Free")}</Badge> : <span>{audienceLabel(e, tr)}</span>}
                  {e.opensAt && e.closesAt && <span>· {tr("{from} to {to}", { from: dateTimeLabel(e.opensAt, tr.lang), to: dateTimeLabel(e.closesAt, tr.lang) })}</span>}
                  {e.missingKey > 0 && <Link href={`/admin/exams/${e.id}`} className="font-medium text-destructive hover:underline">· {tr("answer key not complete")}</Link>}
                  {!e.isPublished && <span>· {tr("draft")}</span>}
                  <span>· {tr(e.attempts === 1 ? "{n} attempt" : "{n} attempts", { n: e.attempts })}</span>
                  {e.averagePercent !== null && <span>· {tr("avg {n}%", { n: e.averagePercent })}</span>}
                  {e.toMark > 0 && (
                    <Link href={`/admin/submissions?exam=${e.id}`} className="font-medium text-primary hover:underline">· {tr("{n} to mark", { n: e.toMark })}</Link>
                  )}
                  {(e.type === "SHEET" || e.hasWritten) && e.averagePercent !== null && (
                    <Link href={`/admin/submissions?status=GRADED&exam=${e.id}`} className="font-medium text-primary hover:underline">· {tr("results")}</Link>
                  )}
                </div>
              </div>
              <ExamRowActions id={e.id} title={e.title} isPublished={e.isPublished} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
