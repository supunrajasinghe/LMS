import { ClipboardList, ListChecks, PenLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExamRowActions } from "@/components/admin/exam-row-actions";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { listAdminExams, type AdminExamRow } from "@/lib/exams/admin-queries";
import { EXAM_TYPE_LABELS } from "@/lib/exams/constants";
import { dateTimeLabel, monthLabel } from "@/lib/months";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Exams" };

/** "2028 Theory + 2 more · Dec 2026", or "12 chosen students". */
function audience(e: AdminExamRow) {
  if (e.visibility === "STUDENTS") return `${e.studentCount} chosen student${e.studentCount === 1 ? "" : "s"}`;
  const [first, ...more] = e.batchTitles;
  return `${more.length === 1 ? `${first} and ${more[0]}` : more.length ? `${first} + ${more.length} more` : first} · ${e.month ? monthLabel(e.month, "short") : ""}`;
}

export default async function AdminExamsPage() {
  await requireRole("ADMIN", "/admin/exams");
  const exams = await listAdminExams();
  return (
    <>
      <PageHeader title="Exams" description="Choice questions are marked automatically; written answers come to Marking.">
        <div className="flex flex-wrap gap-2">
          <Button asChild><Link href="/admin/exams/new?type=MCQ"><PenLine /> New MCQ</Link></Button>
          <Button variant="outline" asChild><Link href="/admin/exams/new?type=ESSAY"><ClipboardList /> New essay paper</Link></Button>
          <Button variant="outline" asChild><Link href="/admin/exams/new?type=SHEET"><ListChecks /> New answer sheet</Link></Button>
        </div>
      </PageHeader>
      {exams.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">No exams yet.</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {exams.map((e) => (
            <li key={e.id} className={cn("flex items-center gap-3 px-4 py-3", !e.isPublished && "bg-muted/30")}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{e.title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge variant="secondary">{e.type === "ESSAY" ? `Essay · ${e.totalMarks} marks` : `${EXAM_TYPE_LABELS[e.type]} · ${e.questionCount} Q · ${e.durationMinutes} min`}</Badge>
                  {e.visibility === "PUBLIC" ? <Badge className="bg-highlight/25 text-highlight-foreground hover:bg-highlight/25">Free</Badge> : <span>{audience(e)}</span>}
                  {e.opensAt && e.closesAt && <span>· {dateTimeLabel(e.opensAt)} to {dateTimeLabel(e.closesAt)}</span>}
                  {e.missingKey > 0 && <Link href={`/admin/exams/${e.id}`} className="font-medium text-destructive hover:underline">· answer key not complete</Link>}
                  {!e.isPublished && <span>· draft</span>}
                  <span>· {e.attempts} attempt{e.attempts === 1 ? "" : "s"}</span>
                  {e.averagePercent !== null && <span>· avg {e.averagePercent}%</span>}
                  {e.toMark > 0 && (
                    <Link href={`/admin/submissions?exam=${e.id}`} className="font-medium text-primary hover:underline">· {e.toMark} to mark</Link>
                  )}
                  {(e.type === "SHEET" || e.hasWritten) && e.averagePercent !== null && (
                    <Link href={`/admin/submissions?status=GRADED&exam=${e.id}`} className="font-medium text-primary hover:underline">· results</Link>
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
