import { CheckCircle2, CircleSlash, Clock, XCircle } from "lucide-react";
import { OPTION_LETTERS } from "@/lib/exams/constants";
import type { ExamLean } from "@/lib/exams/service";
import type { SheetAnswer, SheetLine, SheetQuestion } from "@/lib/exams/sheet";
import type { Dict } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const ICONS: Record<SheetLine["state"], { icon: typeof Clock; className: string }> = {
  RIGHT: { icon: CheckCircle2, className: "text-success" },
  MARKED: { icon: CheckCircle2, className: "text-success" },
  WRONG: { icon: XCircle, className: "text-destructive" },
  BLANK: { icon: XCircle, className: "text-destructive" },
  TO_MARK: { icon: Clock, className: "text-muted-foreground" },
  NO_KEY: { icon: Clock, className: "text-muted-foreground" },
};

/** Every question with the student's answer, the right one and the explanation. */
export function McqReview({ exam, questionLines, answers, lines, t }: { exam: ExamLean; questionLines: SheetQuestion[]; answers: SheetAnswer[]; lines: SheetLine[]; t: Dict }) {
  const x = t.exam;
  const by = new Map(answers.map((a) => [a.questionIndex, a]));
  return (
    <ol className="space-y-4">
      {exam.questions.map((q, i) => {
        const { kind, correct, marks } = questionLines[i];
        const line = lines[i];
        const picked = by.get(i)?.selected ?? [];
        const { icon: Icon, className } = line.state === "MARKED" && line.marks === 0 ? { icon: CircleSlash, className: "text-muted-foreground" } : ICONS[line.state];
        return (
          <li key={i} className="rounded-2xl border bg-card p-4 sm:p-5">
            <div className="flex items-start gap-2">
              <Icon className={cn("mt-0.5 size-5 shrink-0", className)} />
              <p className="min-w-0 flex-1 whitespace-pre-wrap"><span className="font-semibold">{i + 1}.</span> {q.questionText}</p>
              <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{line.marks === null ? t.sheet.lines.toMark : `${line.marks}/${marks}`}</span>
            </div>
            {q.questionImageR2Key && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/files/exam/${exam._id}?q=${i}`} alt="" className="mt-3 max-h-64 rounded-lg border object-contain" />
            )}
            {kind === "WRITTEN" ? (
              line.state !== "BLANK" && <p className="mt-3 whitespace-pre-wrap break-words rounded-lg border px-3 py-2 text-sm">{by.get(i)!.text}</p>
            ) : (
              <ul className="mt-3 space-y-1.5">
                {q.options.map((opt, oi) => (
                  <li key={oi} className={cn("flex gap-2 rounded-lg px-3 py-2 text-sm", correct.includes(oi) ? "bg-success/10 font-medium text-success" : picked.includes(oi) ? "bg-destructive/10 text-destructive" : "text-muted-foreground")}>
                    <span className="font-semibold">{OPTION_LETTERS[oi]}.</span> {opt}
                    {picked.includes(oi) && <span className="ml-auto text-xs">{x.yourAnswer}</span>}
                  </li>
                ))}
              </ul>
            )}
            {line.state === "BLANK" && <p className="mt-2 text-xs text-muted-foreground">{x.notAnswered}</p>}
            {q.explanation && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-secondary px-3 py-2 text-sm"><span className="font-medium">{kind === "WRITTEN" ? `${t.sheet.lines.modelAnswer} ` : x.explanation}</span>{q.explanation}</p>}
          </li>
        );
      })}
    </ol>
  );
}
