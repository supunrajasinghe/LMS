import { optionLabel, sheetGroups, type SheetAnswer, type SheetLine, type SheetQuestion, type SheetSection } from "@/lib/exams/sheet";
import { cn } from "@/lib/utils";

export type SheetLineText = { rightAnswer: string; notAnswered: string; noKey: string; toMark: string; modelAnswer: string };

/**
 * A filled-in paper next to its key: answer-sheet results, and the teacher's
 * view of both papers (`label` and `prompts` are for MCQ: letters and texts).
 */
export function SheetLines({ sheet, sections = [], answers, lines, text, label = optionLabel, prompts = [] }: { sheet: SheetQuestion[]; sections?: SheetSection[]; answers: SheetAnswer[]; lines: SheetLine[]; text: SheetLineText; label?: (option: number) => string; prompts?: string[] }) {
  const labels = (options: number[]) => options.map(label).join(", ");
  const by = new Map(answers.map((a) => [a.questionIndex, a]));
  return (
    <div className="space-y-5">
      {sheetGroups(sections, sheet).map((group) => (
        <section key={group.start}>
          {group.title && <h3 className="mb-2 px-1 font-semibold">{group.title}</h3>}
          <ol start={group.start + 1} className="divide-y overflow-hidden rounded-2xl border bg-card">
            {group.items.map((q, k) => {
              const i = group.start + k;
              const line = lines[i];
              const answer = by.get(i);
              const good = line.marks !== null && line.marks > 0;
              const written = q.kind === "WRITTEN";
              return (
                <li key={i} className="flex gap-3 px-4 py-3 text-sm">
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
                  <span className={cn("shrink-0 tabular-nums", line.marks === null ? "text-xs text-muted-foreground" : good ? "font-semibold text-success" : "text-muted-foreground")}>
                    {line.marks === null ? (line.state === "NO_KEY" ? text.noKey : text.toMark) : `${line.marks}/${q.marks}`}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
