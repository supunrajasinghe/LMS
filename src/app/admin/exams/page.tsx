import { ClipboardList, PenLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExamRowActions } from "@/components/admin/exam-row-actions";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { listAdminExams } from "@/lib/exams/admin-queries";
import { monthLabel } from "@/lib/months";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Exams" };

export default async function AdminExamsPage() {
  await requireRole("ADMIN", "/admin/exams");
  const exams = await listAdminExams();
  return (
    <>
      <PageHeader title="Exams" description="Timed MCQ papers are marked automatically; essay papers come to Marking.">
        <div className="flex gap-2">
          <Button asChild><Link href="/admin/exams/new?type=MCQ"><PenLine /> New MCQ</Link></Button>
          <Button variant="outline" asChild><Link href="/admin/exams/new?type=ESSAY"><ClipboardList /> New essay paper</Link></Button>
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
                  <Badge variant="secondary">{e.type === "MCQ" ? `MCQ · ${e.questionCount} Q · ${e.durationMinutes} min` : `Essay · ${e.totalMarks} marks`}</Badge>
                  {e.visibility === "PUBLIC" ? <Badge className="bg-highlight/25 text-highlight-foreground hover:bg-highlight/25">Free</Badge> : <span>{e.batchTitle} · {e.month ? monthLabel(e.month, "short") : ""}</span>}
                  {!e.isPublished && <span>· draft</span>}
                  <span>· {e.attempts} attempt{e.attempts === 1 ? "" : "s"}</span>
                  {e.averagePercent !== null && <span>· avg {e.averagePercent}%</span>}
                  {e.toMark > 0 && (
                    <Link href={`/admin/submissions?exam=${e.id}`} className="font-medium text-primary hover:underline">· {e.toMark} to mark</Link>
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
