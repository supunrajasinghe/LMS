import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import { EXAM_TYPE_LABELS } from "@/lib/exams/constants";
import { percent } from "@/lib/exams/grading";
import { listMarkedExams, listMarking } from "@/lib/exams/marking";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Marking" };

const dateFmt = new Intl.DateTimeFormat("en-LK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Colombo" });

export default async function MarkingPage({ searchParams }: PageProps<"/admin/submissions">) {
  await requireRole("ADMIN", "/admin/submissions");
  const sp = await searchParams;
  const status = sp.status === "GRADED" ? "GRADED" : "SUBMITTED";
  const examId = typeof sp.exam === "string" ? sp.exam : undefined;
  const [rows, exams] = await Promise.all([listMarking({ status, examId }), listMarkedExams()]);
  const href = (s: string, e?: string) => `/admin/submissions?status=${s}${e ? `&exam=${e}` : ""}`;
  return (
    <>
      <PageHeader title="Marking" description="Essay, structured and written answers, oldest first." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(["SUBMITTED", "GRADED"] as const).map((s) => (
          <Link key={s} href={href(s, examId)} className={cn("rounded-full border px-3.5 py-1.5 text-sm", status === s ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground")}>
            {s === "SUBMITTED" ? "To mark" : "Marked"}
          </Link>
        ))}
        <form action="/admin/submissions" className="ml-auto">
          <input type="hidden" name="status" value={status} />
          <select name="exam" defaultValue={examId ?? ""} className="h-9 rounded-md border bg-card px-2 text-sm" aria-label="Filter by exam">
            <option value="">All papers</option>
            {exams.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select>
          <button type="submit" className="ml-1 h-9 rounded-md border bg-card px-3 text-sm">Filter</button>
        </form>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">{status === "SUBMITTED" ? "Nothing to mark. 🎉" : "Nothing marked yet."}</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/admin/submissions/${r.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{r.studentName} <span className="font-mono text-xs text-muted-foreground">{r.studentCode}</span></p>
                  <p className="truncate text-sm text-muted-foreground">{r.examTitle} · {r.examType !== "ESSAY" ? EXAM_TYPE_LABELS[r.examType] : r.pdf ? "PDF" : `${r.pages} page${r.pages === 1 ? "" : "s"}`}{r.submittedAt ? ` · ${dateFmt.format(r.submittedAt)}` : ""}</p>
                </div>
                {r.status === "GRADED" ? (
                  <span className="text-sm font-semibold tabular-nums">{r.score}/{r.totalMarks} · {percent(r.score, r.totalMarks)}%</span>
                ) : (
                  <span className="rounded-full bg-highlight/25 px-2.5 py-0.5 text-xs font-medium text-highlight-foreground">Mark</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
