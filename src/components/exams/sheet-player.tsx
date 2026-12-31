"use client";

import { Loader2, Send } from "lucide-react";
import { useState } from "react";
import { AttemptActions, AttemptBar, FinishDialog, WrittenBox } from "@/components/exams/attempt-parts";
import { EMPTY_ANSWER, isAnswered, useAttempt, type Answer } from "@/components/exams/use-attempt";
import { Button } from "@/components/ui/button";
import { optionLabel, sheetGroups, sheetTotal, type SheetKind, type SheetSection, type WritingSpace } from "@/lib/exams/sheet";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** No key here: the right answers never reach the browser before results are out. */
export type PlayerLine = { kind: SheetKind; optionCount: number; marks: number; space?: WritingSpace };

type Props = {
  examId: string;
  title: string;
  lines: PlayerLine[];
  sections: SheetSection[];
  initialAnswers: Record<number, Answer>;
  deadline: string;
  serverNow: string;
};

/** The whole answer sheet on one page: sections and spaces, never the questions (plan 0001 D-38, D-43). */
export function SheetPlayer({ title, lines, sections, ...options }: Props) {
  const attempt = useAttempt(options);
  const { answers, failed, submitting } = attempt;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const t = useT();
  const s = t.sheet;
  const answered = lines.filter((_, i) => isAnswered(answers[i])).length;

  return (
    <div className="mx-auto max-w-3xl pb-2 lg:pb-0">
      <AttemptBar attempt={attempt} title={title} answered={answered} total={lines.length} />

      {sheetGroups(sections, lines).map((group) => (
        <section key={group.start} className="mb-6">
          {group.title && (
            <div className="mb-2 px-1">
              <h2 className="text-lg font-semibold">{group.title}</h2>
              <p className="text-sm text-muted-foreground">{s.subtitle(group.items.length, sheetTotal(group.items))}</p>
            </div>
          )}
          <ol start={group.start + 1} className="divide-y overflow-hidden rounded-2xl border bg-card">
            {group.items.map((line, k) => {
              const i = group.start + k;
              const a = answers[i] ?? EMPTY_ANSWER;
              const several = line.kind === "MULTI";
              return (
                <li key={i} className={cn("flex gap-2 px-2.5 py-3 sm:gap-4 sm:px-4", failed.has(i) && "bg-destructive/5")}>
                  <span className={cn("mt-2.5 grid h-7 w-7 shrink-0 place-items-center rounded-md text-sm font-bold tabular-nums", isAnswered(a) ? "bg-primary/10 text-primary" : "text-muted-foreground")}>{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    {line.kind === "WRITTEN" ? (
                      <WrittenBox attempt={attempt} index={i} space={line.space ?? "SHORT"} />
                    ) : (
                      <div className="flex flex-wrap gap-1.5 sm:gap-2.5" role={several ? "group" : "radiogroup"} aria-label={t.player.options(i + 1)}>
                        {Array.from({ length: line.optionCount }, (_, o) => {
                          const on = a.selected.includes(o);
                          return (
                            // Tapping a filled bubble again rubs it out, as on paper.
                            <button key={o} type="button" role={several ? "checkbox" : "radio"} aria-checked={on} aria-label={s.optionAria(i + 1, optionLabel(o))} onClick={() => (on && !several ? attempt.clear(i) : attempt.tap(i, o, several))} className={cn("grid size-12 place-items-center border-2 text-lg font-bold transition active:scale-95", several ? "rounded-xl" : "rounded-full", on ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary/50")}>
                              {optionLabel(o)}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {several && <p className="mt-1.5 text-xs text-muted-foreground">{s.chooseAll}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      <AttemptActions>
        <Button className="h-12 w-full" onClick={() => setConfirmOpen(true)} disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : <Send />} {s.finish}
        </Button>
      </AttemptActions>
      <FinishDialog attempt={attempt} open={confirmOpen} onOpenChange={setConfirmOpen} unanswered={lines.length - answered} sending={s.sending} />
    </div>
  );
}
