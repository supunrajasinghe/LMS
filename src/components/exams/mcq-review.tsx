import { Check, X } from "lucide-react";
import { HIDE_WHEN_REVISING, MarkChip } from "@/components/exams/score-hero";
import type { MarkedQuestion } from "@/lib/api/types";
import { OPTION_LETTERS } from "@/lib/exams/constants";
import { lineResult, toRevise, type SheetAnswer } from "@/lib/exams/sheet";
import type { Dict } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Every question with the student's answer, the right one and the explanation. */
export function McqReview({ examId, questions, answers, t }: { examId: string; questions: MarkedQuestion[]; answers: SheetAnswer[]; t: Dict }) {
  const x = t.exam;
  const by = new Map(answers.map((a) => [a.questionIndex, a]));
  return (
    <ol className="space-y-4">
      {questions.map((q, i) => {
        const { kind, correct, marks, line } = q;
        const picked = by.get(i)?.selected ?? [];
        const result = lineResult(line, marks);
        return (
          <li key={i} className={cn("rounded-2xl border bg-card p-4 sm:p-5", !toRevise(result) && HIDE_WHEN_REVISING)}>
            <div className="flex items-start gap-3">
              <p className="min-w-0 flex-1 whitespace-pre-wrap font-medium"><span className="font-bold">{i + 1}.</span> {q.text}</p>
              <MarkChip result={result} name={x.results[result]}>{line.marks === null ? t.sheet.lines.toMark : `${line.marks}/${marks}`}</MarkChip>
            </div>
            {q.hasImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/files/exam/${examId}?q=${i}`} alt="" className="mt-3 max-h-64 rounded-lg border object-contain" />
            )}
            {kind === "WRITTEN" ? (
              line.state !== "BLANK" && <p className="mt-3 whitespace-pre-wrap break-words rounded-xl border px-3 py-2.5 text-sm">{by.get(i)!.text}</p>
            ) : (
              <ul className="mt-3 space-y-1.5">
                {q.options.map((opt, oi) => {
                  const right = correct.includes(oi);
                  const mine = picked.includes(oi);
                  return (
                    <li key={oi} className={cn("flex items-center gap-2.5 rounded-xl border px-3 py-2 text-sm", right ? "border-success/40 bg-success/10 font-medium text-success" : mine ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-transparent text-muted-foreground")}>
                      <span className="w-4 shrink-0 font-bold">{OPTION_LETTERS[oi]}</span>
                      <span className="min-w-0 flex-1 break-words">
                        {opt}
                        {mine && <span className="mt-0.5 block text-xs font-normal sm:hidden">{x.yourAnswer}</span>}
                      </span>
                      {mine && <span className="hidden shrink-0 text-xs font-normal sm:block">{x.yourAnswer}</span>}
                      {right ? <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden /> : mine ? <X className="size-4 shrink-0" strokeWidth={3} aria-hidden /> : null}
                    </li>
                  );
                })}
              </ul>
            )}
            {line.state === "BLANK" && <p className="mt-2 text-sm text-muted-foreground">{x.notAnswered}</p>}
            {q.explanation && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-secondary px-3 py-2.5 text-sm"><span className="font-semibold">{kind === "WRITTEN" ? `${t.sheet.lines.modelAnswer} ` : x.explanation}</span>{q.explanation}</p>}
          </li>
        );
      })}
    </ol>
  );
}
