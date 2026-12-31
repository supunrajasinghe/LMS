"use client";

import { Check, ChevronLeft, ChevronRight, LayoutGrid, Loader2, Send } from "lucide-react";
import { useRef, useState } from "react";
import { AttemptActions, AttemptBar, FinishDialog, WrittenBox } from "@/components/exams/attempt-parts";
import { EMPTY_ANSWER, isAnswered, useAttempt, type Answer } from "@/components/exams/use-attempt";
import { Button } from "@/components/ui/button";
import { OPTION_LETTERS } from "@/lib/exams/constants";
import type { ExamQuestion } from "@/lib/api/types";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

type Props = {
  examId: string;
  title: string;
  /** Correct answers and explanations are never sent to this component. */
  questions: ExamQuestion[];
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

  const jumpTo = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const go = (i: number) => {
    setCurrent(i);
    // A new question starts at its first line.
    if (top.current && top.current.getBoundingClientRect().top < 0) window.scrollTo({ top: 0 });
  };

  return (
    <div ref={top} className="mx-auto max-w-5xl pb-4 lg:pb-0">
      <AttemptBar attempt={attempt} title={title} answered={answered} total={questions.length} />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_17rem]">
        <div>
          <article className="rounded-2xl border bg-card p-4 sm:p-6">
            <p className="flex items-baseline justify-between gap-3 text-sm font-semibold text-primary">
              {p.questionOf(current + 1, questions.length)}
              {q.marks !== 1 && <span className="font-medium text-muted-foreground">{p.marks(q.marks)}</span>}
            </p>
            {q.text && <p className="mt-2 whitespace-pre-wrap text-lg font-medium leading-relaxed sm:text-xl sm:leading-relaxed">{q.text}</p>}
            {q.hasImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/files/exam/${options.examId}?q=${current}`} alt={p.picture(current + 1)} className="mt-3 h-56 w-full rounded-xl border bg-muted object-contain sm:h-80" />
            )}

            {q.kind === "WRITTEN" ? (
              <div className="mt-5">
                <WrittenBox key={current} attempt={attempt} index={current} space="MEDIUM" />
              </div>
            ) : (
              <>
                {several && <p className="mt-4 text-sm font-medium text-muted-foreground">{t.sheet.chooseAll}</p>}
                <div className={cn("space-y-3", several ? "mt-2.5" : "mt-5")} role={several ? "group" : "radiogroup"} aria-label={p.options(current + 1)}>
                  {q.options.map((opt, oi) => {
                    const on = chosen.includes(oi);
                    return (
                      <button
                        key={oi}
                        type="button"
                        role={several ? "checkbox" : "radio"}
                        aria-checked={on}
                        onClick={() => attempt.tap(current, oi, several)}
                        className={cn("flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 px-3 py-2.5 text-left transition active:scale-[0.99]", on ? "border-primary bg-primary/10 font-medium" : "bg-background hover:border-primary/40 hover:bg-accent/40")}
                      >
                        <span className={cn("grid size-10 shrink-0 place-items-center border-2 font-bold", several ? "rounded-xl" : "rounded-full", on ? "border-primary bg-primary text-primary-foreground" : "bg-card")}>{OPTION_LETTERS[oi]}</span>
                        <span className="min-w-0 flex-1 break-words">{opt}</span>
                        <Check className={cn("size-5 shrink-0 text-primary", !on && "invisible")} strokeWidth={3} aria-hidden />
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </article>

          <AttemptActions>
            <Button variant="outline" className="h-12 flex-1 lg:flex-none lg:px-6" onClick={() => go(current - 1)} disabled={current === 0}><ChevronLeft /> {p.previous}</Button>
            <Button variant="secondary" size="icon" className="size-12 lg:hidden" aria-label={p.jump} onClick={() => jumpTo.current?.scrollIntoView({ behavior: "smooth", block: "center" })}><LayoutGrid /></Button>
            {current < questions.length - 1 ? (
              <Button className="h-12 flex-1 lg:ml-auto lg:flex-none lg:px-8" onClick={() => go(current + 1)}>{p.next} <ChevronRight /></Button>
            ) : (
              <Button className="h-12 flex-1 lg:ml-auto lg:flex-none lg:px-8" onClick={() => setConfirmOpen(true)} disabled={submitting}><Send /> {p.finish}</Button>
            )}
          </AttemptActions>
        </div>

        <div ref={jumpTo} className="rounded-2xl border bg-card p-4 lg:sticky lg:top-48">
          <p className="mb-3 text-sm font-semibold">{p.jump}</p>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-10 lg:grid-cols-5">
            {questions.map((_, i) => {
              const done = isAnswered(answers[i]);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => go(i)}
                  aria-current={i === current ? "step" : undefined}
                  className={cn("h-11 rounded-lg border text-sm font-semibold tabular-nums", done ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground", failed.has(i) && "border-destructive bg-destructive/10 text-destructive", i === current && "ring-2 ring-cta ring-offset-2 ring-offset-card")}
                  aria-label={p.questionAria(i + 1, done)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <Button variant="secondary" className="mt-4 h-11 w-full" onClick={() => setConfirmOpen(true)} disabled={submitting}>
            {submitting ? <Loader2 className="animate-spin" /> : <Send />} {marksAtOnce ? p.finishAndSee : t.sheet.finish}
          </Button>
        </div>
      </div>

      <FinishDialog attempt={attempt} open={confirmOpen} onOpenChange={setConfirmOpen} unanswered={questions.length - answered} sending={marksAtOnce ? p.marking : t.sheet.sending} />
    </div>
  );
}
