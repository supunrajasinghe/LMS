import { HIDE_WHEN_REVISING, MarkChip } from "@/components/exams/score-hero";
import { lineResult, optionLabel, sheetGroups, toRevise, type SheetAnswer, type SheetLine, type SheetQuestion, type SheetSection } from "@/lib/exams/sheet";
import type { Dict } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type SheetLineText = { rightAnswer: string; notAnswered: string; noKey: string; toMark: string; modelAnswer: string };

/**
 * A filled-in paper next to its key: answer-sheet results, and the teacher's
 * view of both papers (`label` and `prompts` are for MCQ: letters and texts).
 */
export function SheetLines({ sheet, sections = [], answers, lines, text, label = optionLabel, prompts = [], names }: { sheet: SheetQuestion[]; sections?: SheetSection[]; answers: SheetAnswer[]; lines: SheetLine[]; text: SheetLineText; label?: (option: number) => string; prompts?: string[]; names?: Dict["exam"]["results"] }) {
  const labels = (options: number[]) => options.map(label).join(", ");
  const by = new Map(answers.map((a) => [a.questionIndex, a]));
  return (
    <div className="space-y-5">
      {sheetGroups(sections, sheet).map((group) => (
        <section key={group.start} className={cn(!group.items.some((q, k) => toRevise(lineResult(lines[group.start + k], q.marks))) && HIDE_WHEN_REVISING)}>
          {group.title && <h3 className="mb-2 px-1 font-semibold">{group.title}</h3>}
          <ol start={group.start + 1} className="divide-y overflow-hidden rounded-2xl border bg-card">
            {group.items.map((q, k) => {
              const i = group.start + k;
              const line = lines[i];
              const answer = by.get(i);
              const result = lineResult(line, q.marks);
              const written = q.kind === "WRITTEN";
              return (
                <li key={i} className={cn("flex gap-3 px-4 py-3 text-sm", !toRevise(result) && HIDE_WHEN_REVISING)}>
                  <span className="w-7 shrink-0 font-semibold tabular-nums">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    {prompts[i] && <p className="mb-1 line-clamp-2 text-muted-foreground">{prompts[i]}</p>}
                    {line.state === "BLANK" || (line.state === "NO_KEY" && !answer?.selected.length) ? (
                      <p className="text-muted-foreground">{text.notAnswered}</p>
                    ) : (
                      <p className={cn("whitespace-pre-wrap break-words", !written && "font-semibold", line.state === "WRONG" && "text-destructive", line.state === "RIGHT" && "text-success")}>
                        {written ? answer!.text : labels(answer!.selected)}
                      </p>
                    )}
                    {!written && line.state !== "RIGHT" && line.state !== "NO_KEY" && <p className="mt-0.5 text-muted-foreground">{text.rightAnswer} <span className="font-semibold text-success">{labels(q.correct)}</span></p>}
                    {written && q.modelAnswer && <p className="mt-1.5 whitespace-pre-wrap rounded-lg bg-secondary px-3 py-2"><span className="font-medium">{text.modelAnswer} </span>{q.modelAnswer}</p>}
                  </div>
                  <MarkChip result={result} name={names?.[result]}>
                    {line.marks === null ? (line.state === "NO_KEY" ? text.noKey : text.toMark) : `${line.marks}/${q.marks}`}
                  </MarkChip>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
