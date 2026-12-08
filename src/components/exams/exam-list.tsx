import { CheckCircle2, ChevronRight, ClipboardList, Clock, Lock, PenLine } from "lucide-react";
import Link from "next/link";
import type { StudentExamRow } from "@/lib/exams/student-queries";
import { monthLabel } from "@/lib/months";
import { cn } from "@/lib/utils";

function statusText(e: StudentExamRow) {
  if (!e.unlocked) return "Locked — pay for the month";
  if (e.status === "GRADED") return `${e.score}/${e.totalMarks} · ${e.percent}%`;
  if (e.status === "SUBMITTED") return "Sent — waiting for marks";
  if (e.status === "IN_PROGRESS") return "In progress — continue";
  return e.type === "MCQ" ? `${e.durationMinutes} min timed` : `${e.totalMarks} marks · upload photos`;
}

export function ExamList({ exams, empty }: { exams: StudentExamRow[]; empty: string }) {
  if (exams.length === 0) {
    return <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-8 text-center text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
      {exams.map((e) => {
        const Icon = !e.unlocked ? Lock : e.status === "GRADED" ? CheckCircle2 : e.status === "SUBMITTED" ? Clock : e.type === "MCQ" ? PenLine : ClipboardList;
        return (
          <li key={e.id}>
            <Link href={`/dashboard/exams/${e.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-muted/40">
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", !e.unlocked ? "bg-muted text-muted-foreground" : e.status === "GRADED" ? "bg-success/15 text-success" : "bg-primary/10 text-primary")}>
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{e.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {e.type === "MCQ" ? "MCQ" : "Essay"} · {e.visibility === "PUBLIC" ? "Free" : `${e.batchTitle ?? ""} · ${e.month ? monthLabel(e.month, "short") : ""}`} · {statusText(e)}
                </p>
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
