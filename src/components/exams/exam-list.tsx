import { CheckCircle2, ChevronRight, ClipboardList, Clock, ListChecks, Lock, PenLine } from "lucide-react";
import Link from "next/link";
import type { StudentExamRow } from "@/lib/exams/student-queries";
import type { Dict, Lang } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";
import { dateTimeLabel, monthLabel } from "@/lib/months";
import { cn } from "@/lib/utils";

function statusText(e: StudentExamRow, t: Dict, lang: Lang) {
  if (!e.unlocked) return t.exams.statusLocked;
  if (e.status === "GRADED") return `${e.score}/${e.totalMarks} · ${e.percent}%`;
  if (e.status === "SUBMITTED") return t.exams.statusSent;
  if (e.status === "IN_PROGRESS") return t.exams.statusInProgress;
  if (e.phase === "CLOSED") return t.exams.statusClosed;
  if (e.phase === "BEFORE") return t.exams.statusOpens(dateTimeLabel(e.opensAt!, lang));
  return e.type === "ESSAY" ? t.exams.statusEssay(e.totalMarks) : t.exams.statusTimed(e.durationMinutes);
}

export async function ExamList({ exams, empty }: { exams: StudentExamRow[]; empty: string }) {
  const [t, lang] = await Promise.all([getT(), getLang()]);
  if (exams.length === 0) {
    return <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-8 text-center text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
      {exams.map((e) => {
        const Icon = !e.unlocked ? Lock : e.status === "GRADED" ? CheckCircle2 : e.status === "SUBMITTED" ? Clock : e.type === "ESSAY" ? ClipboardList : e.type === "SHEET" ? ListChecks : PenLine;
        return (
          <li key={e.id}>
            <Link href={`/dashboard/exams/${e.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-muted/40">
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", !e.unlocked ? "bg-muted text-muted-foreground" : e.status === "GRADED" ? "bg-success/15 text-success" : "bg-primary/10 text-primary")}>
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{e.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {e.type === "MCQ" ? t.common.mcq : e.type === "SHEET" ? t.common.sheet : t.common.essay} · {e.visibility === "PUBLIC" ? t.common.free : e.visibility === "STUDENTS" ? t.common.forYou : `${e.batchTitle ?? ""} · ${e.month ? monthLabel(e.month, "short", lang) : ""}`} · {statusText(e, t, lang)}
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
