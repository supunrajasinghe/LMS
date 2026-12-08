"use client";

import { AlertTriangle, ChevronLeft, ChevronRight, Clock, Loader2, Send } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OPTION_LETTERS } from "@/lib/exams/constants";
import { saveAnswerAction, submitMcqAction } from "@/lib/exams/student-actions";
import { useMessage, useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export type PlayerQuestion = { questionText: string; hasImage: boolean; options: string[] };

type Props = {
  examId: string;
  title: string;
  questions: PlayerQuestion[];
  initialAnswers: Record<number, number>;
  deadline: string;
  serverNow: string;
};

function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(sec).padStart(2, "0")}`;
}

/**
 * Timed MCQ attempt. The server holds the clock (deadline); each answer is
 * saved as it is chosen, so a refresh or a dropped connection loses nothing.
 * Correct answers are never sent to this component.
 */
export function McqPlayer({ examId, title, questions, initialAnswers, deadline, serverNow }: Props) {
  const [answers, setAnswers] = useState<Record<number, number>>(initialAnswers);
  const [current, setCurrent] = useState(0);
  const [saving, setSaving] = useState(0);
  const [failed, setFailed] = useState<Set<number>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, startSubmit] = useTransition();
  const submitted = useRef(false);
  const t = useT();
  const tm = useMessage();
  const p = t.player;

  // Device clock vs server clock, so a wrong phone clock can't add time.
  const [skew] = useState(() => new Date(serverNow).getTime() - Date.now());
  const deadlineMs = new Date(deadline).getTime();
  const [left, setLeft] = useState(() => deadlineMs - (Date.now() + skew));

  const submit = useCallback(() => {
    if (submitted.current) return;
    submitted.current = true;
    startSubmit(async () => {
      const res = await submitMcqAction(examId);
      if (res?.error) {
        submitted.current = false;
        toast.error(tm(res.error));
      }
    });
  }, [examId, tm]);

  useEffect(() => {
    const t = setInterval(() => {
      const ms = deadlineMs - (Date.now() + skew);
      setLeft(ms);
      if (ms <= 0) {
        clearInterval(t);
        submit();
      }
    }, 500);
    return () => clearInterval(t);
  }, [deadlineMs, skew, submit]);

  async function choose(qi: number, oi: number) {
    if (submitted.current) return;
    setAnswers((a) => ({ ...a, [qi]: oi }));
    setSaving((n) => n + 1);
    try {
      const res = await saveAnswerAction(examId, qi, oi);
      if (res.expired) return submit();
      setFailed((f) => {
        const next = new Set(f);
        if (res.error) next.add(qi);
        else next.delete(qi);
        return next;
      });
      if (res.error) toast.error(tm(res.error));
    } catch {
      setFailed((f) => new Set(f).add(qi));
    } finally {
      setSaving((n) => n - 1);
    }
  }

  const answered = Object.keys(answers).length;
  const q = questions[current];
  const low = left < 5 * 60_000;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="sticky top-14 z-20 -mx-4 mb-4 flex items-center justify-between gap-3 border-b bg-background/95 px-4 py-2.5 backdrop-blur sm:mx-0 sm:rounded-xl sm:border lg:top-16">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">
            {p.progress(answered, questions.length)} · {saving > 0 ? p.saving : failed.size ? p.notSaved(failed.size) : p.allSaved}
          </p>
        </div>
        <div className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-lg font-semibold tabular-nums", low ? "bg-destructive/10 text-destructive" : "bg-secondary")} role="timer" aria-live="off">
          <Clock className="size-4" /> {clock(left)}
        </div>
      </div>

      <article className="rounded-2xl border bg-card p-5 sm:p-6">
        <p className="text-sm font-medium text-primary">{p.questionOf(current + 1, questions.length)}</p>
        {q.questionText && <p className="mt-2 whitespace-pre-wrap text-lg leading-relaxed">{q.questionText}</p>}
        {q.hasImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/files/exam/${examId}?q=${current}`} alt={p.picture(current + 1)} className="mt-3 h-64 w-full rounded-lg border bg-muted object-contain sm:h-80" />
        )}
        <div className="mt-5 space-y-2.5" role="radiogroup" aria-label={p.options(current + 1)}>
          {q.options.map((opt, oi) => {
            const chosen = answers[current] === oi;
            return (
              <button
                key={oi}
                type="button"
                role="radio"
                aria-checked={chosen}
                onClick={() => choose(current, oi)}
                className={cn("flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition", chosen ? "border-primary bg-primary/5 ring-2 ring-primary/30" : "hover:border-primary/40 hover:bg-accent/40")}
              >
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-full border text-sm font-semibold", chosen && "border-primary bg-primary text-primary-foreground")}>{OPTION_LETTERS[oi]}</span>
                <span className="pt-1">{opt}</span>
              </button>
            );
          })}
        </div>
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
              className={cn("aspect-square rounded-lg border text-sm font-medium tabular-nums", i === current && "ring-2 ring-primary", answers[i] !== undefined ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground", failed.has(i) && "border-destructive text-destructive")}
              aria-label={p.questionAria(i + 1, answers[i] !== undefined)}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <Button variant="secondary" className="mt-4 w-full" onClick={() => setConfirmOpen(true)} disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : <Send />} {p.finishAndSee}
        </Button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{p.confirmTitle}</DialogTitle>
            <DialogDescription>
              {answered < questions.length ? (
                <span className="flex items-start gap-2 text-destructive"><AlertTriangle className="mt-0.5 size-4 shrink-0" /> {p.unanswered(questions.length - answered)}</span>
              ) : (
                p.allAnswered
              )}{" "}
              {p.cantChange}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>{p.keepGoing}</Button>
            <Button onClick={submit} disabled={submitting || saving > 0}>{(submitting || saving > 0) && <Loader2 className="animate-spin" />} {p.finish}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {submitting && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 backdrop-blur-sm">
          <p className="flex items-center gap-2 font-medium"><Loader2 className="animate-spin" /> {p.marking}</p>
        </div>
      )}
    </div>
  );
}
