"use client";

import { ChevronLeft, ChevronRight, Loader2, Send } from "lucide-react";
import { useState } from "react";
import { AttemptBar, FinishDialog, WrittenBox } from "@/components/exams/attempt-parts";
import { EMPTY_ANSWER, isAnswered, useAttempt, type Answer } from "@/components/exams/use-attempt";
import { Button } from "@/components/ui/button";
import { OPTION_LETTERS } from "@/lib/exams/constants";
import type { SheetKind } from "@/lib/exams/sheet";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** Correct answers and explanations are never sent to this component. */
export type PlayerQuestion = { questionText: string; hasImage: boolean; kind: SheetKind; options: string[]; marks: number };

type Props = {
  examId: string;
  title: string;
  questions: PlayerQuestion[];
  /** Marks show at once after finishing; false when they wait for the paper to close. */
  marksAtOnce: boolean;
  initialAnswers: Record<number, Answer>;
  deadline: string;
  serverNow: string;
};

/** Timed MCQ paper, one question at a time: one answer, several, or written (plan 0001 D-42). */
export function McqPlayer({ title, questions, marksAtOnce, ...options }: Props) {
  const attempt = useAttempt(options);
  const { answers, failed, submitting } = attempt;
  const [current, setCurrent] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const t = useT();
  const p = t.player;
  const answered = questions.filter((_, i) => isAnswered(answers[i])).length;
  const q = questions[current];
  const several = q.kind === "MULTI";
  const chosen = (answers[current] ?? EMPTY_ANSWER).selected;

  return (
    <div className="mx-auto max-w-3xl">
      <AttemptBar attempt={attempt} title={title} answered={answered} total={questions.length} />

      <article className="rounded-2xl border bg-card p-5 sm:p-6">
        <p className="flex items-baseline justify-between gap-3 text-sm font-medium text-primary">
          {p.questionOf(current + 1, questions.length)}
          {q.marks !== 1 && <span className="text-muted-foreground">{p.marks(q.marks)}</span>}
        </p>
        {q.questionText && <p className="mt-2 whitespace-pre-wrap text-lg leading-relaxed">{q.questionText}</p>}
        {q.hasImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/files/exam/${options.examId}?q=${current}`} alt={p.picture(current + 1)} className="mt-3 h-64 w-full rounded-lg border bg-muted object-contain sm:h-80" />
        )}
        {q.kind === "WRITTEN" ? (
          <div className="mt-5">
            <WrittenBox key={current} attempt={attempt} index={current} space="MEDIUM" />
          </div>
        ) : (
          <>
            {several && <p className="mt-3 text-sm text-muted-foreground">{t.sheet.chooseAll}</p>}
            <div className="mt-5 space-y-2.5" role={several ? "group" : "radiogroup"} aria-label={p.options(current + 1)}>
              {q.options.map((opt, oi) => {
                const on = chosen.includes(oi);
                return (
                  <button
                    key={oi}
                    type="button"
                    role={several ? "checkbox" : "radio"}
                    aria-checked={on}
                    onClick={() => attempt.tap(current, oi, several)}
                    className={cn("flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition", on ? "border-primary bg-primary/5 ring-2 ring-primary/30" : "hover:border-primary/40 hover:bg-accent/40")}
                  >
                    <span className={cn("grid size-8 shrink-0 place-items-center border text-sm font-semibold", several ? "rounded-lg" : "rounded-full", on && "border-primary bg-primary text-primary-foreground")}>{OPTION_LETTERS[oi]}</span>
                    <span className="pt-1">{opt}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </article>

      <div className="mt-4 flex items-center justify-between gap-2">
        <Button variant="outline" onClick={() => setCurrent((c) => c - 1)} disabled={current === 0}><ChevronLeft /> {p.previous}</Button>
        {current < questions.length - 1 ? (
          <Button onClick={() => setCurrent((c) => c + 1)}>{p.next} <ChevronRight /></Button>
        ) : (
          <Button onClick={() => setConfirmOpen(true)} disabled={submitting}><Send /> {p.finish}</Button>
        )}
      </div>

      <div className="mt-6 rounded-2xl border bg-card p-4">
        <p className="mb-3 text-sm font-medium">{p.jump}</p>
        <div className="grid grid-cols-8 gap-2 sm:grid-cols-10">
          {questions.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setCurrent(i)}
              className={cn("aspect-square rounded-lg border text-sm font-medium tabular-nums", i === current && "ring-2 ring-primary", isAnswered(answers[i]) ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground", failed.has(i) && "border-destructive text-destructive")}
              aria-label={p.questionAria(i + 1, isAnswered(answers[i]))}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <Button variant="secondary" className="mt-4 w-full" onClick={() => setConfirmOpen(true)} disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : <Send />} {marksAtOnce ? p.finishAndSee : t.sheet.finish}
        </Button>
      </div>

      <FinishDialog attempt={attempt} open={confirmOpen} onOpenChange={setConfirmOpen} unanswered={questions.length - answered} sending={marksAtOnce ? p.marking : t.sheet.sending} />
    </div>
  );
}
