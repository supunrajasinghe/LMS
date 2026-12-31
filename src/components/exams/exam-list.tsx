import { CheckCircle2, ChevronRight, ClipboardList, Clock, ListChecks, Lock, PenLine, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ExamRow, ExamState } from "@/lib/api/types";
import type { Dict, Lang } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";
import { dateTimeLabel, monthLabel } from "@/lib/months";
import { cn } from "@/lib/utils";

/** "A · B", leaving out what is empty. */
const dots = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");

function statusText(e: ExamRow, t: Dict, lang: Lang): string {
  const x = t.exams;
  const when = (iso: string) => dateTimeLabel(new Date(iso), lang);
  switch (e.state) {
    case "LOCKED": return x.statusLocked;
    case "MARKED": return `${e.score}/${e.totalMarks}`;
    case "SENT": return x.statusSent;
    case "IN_PROGRESS": return x.statusInProgress;
    case "MISSED": return x.statusClosed;
    case "NOT_OPEN": return x.statusOpens(when(e.opensAt!));
    case "TO_DO": return e.type === "ESSAY" ? x.statusEssay(e.totalMarks) : dots(x.statusTimed(e.durationMinutes), e.closesAt && x.statusCloses(when(e.closesAt)));
  }
}

/** Kind, month and status of a paper; the batch too when the list mixes several. */
export function examDetail(e: ExamRow, t: Dict, lang: Lang, withBatch = false): string {
  const kinds = { MCQ: t.common.mcq, SHEET: t.common.sheet, ESSAY: t.common.essay };
  return dots(kinds[e.type], e.month ? dots(withBatch && e.batchTitle, monthLabel(e.month, "short", lang)) : e.forYou ? t.common.forYou : t.common.free, statusText(e, t, lang));
}

export const EXAM_ICON: Record<ExamRow["type"], LucideIcon> = { MCQ: PenLine, SHEET: ListChecks, ESSAY: ClipboardList };
const STATE_ICON: Partial<Record<ExamState, LucideIcon>> = { LOCKED: Lock, MARKED: CheckCircle2, SENT: Clock, NOT_OPEN: Clock };
const TILE: Partial<Record<ExamState, string>> = {
  LOCKED: "bg-muted text-muted-foreground",
  MISSED: "bg-muted text-muted-foreground",
  NOT_OPEN: "bg-muted text-muted-foreground",
  MARKED: "bg-success/15 text-success",
  IN_PROGRESS: "bg-highlight/20 text-highlight-foreground",
};
/** An A is green, a pass blue, anything lower amber: something to work on, not an alarm. */
const scoreTone = (percent: number) => (percent >= 75 ? "bg-success/15 text-success" : percent >= 35 ? "bg-primary/10 text-primary" : "bg-highlight/20 text-highlight-foreground");

export async function ExamList({ exams }: { exams: ExamRow[] }) {
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const mixed = new Set(exams.flatMap((e) => e.batchTitle ?? [])).size > 1;
  return (
    <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
      {exams.map((e) => {
        const Icon = STATE_ICON[e.state] ?? EXAM_ICON[e.type];
        return (
          <li key={e.id}>
            <Link href={`/dashboard/exams/${e.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50">
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", TILE[e.state] ?? "bg-primary/10 text-primary")}>
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 font-medium leading-snug [&:lang(si)]:leading-normal">{e.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{examDetail(e, t, lang, mixed)}</p>
              </div>
              {e.percent !== null ? (
                <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums", scoreTone(e.percent))}>{e.percent}%</span>
              ) : (
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
