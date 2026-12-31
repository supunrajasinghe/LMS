"use client";

import { AlertTriangle, CheckCircle2, Clock, Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { clock, timeLevel } from "@/lib/exams/constants";
import { MAX_WRITTEN_LENGTH, type WritingSpace } from "@/lib/exams/sheet";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { EMPTY_ANSWER, type Attempt } from "./use-attempt";

/** Title, progress, save state and the time left; stays in view while scrolling. */
export function AttemptBar({ attempt, title, answered, total }: { attempt: Attempt; title: string; answered: number; total: number }) {
  const p = useT().player;
  const { failed, busy, left } = attempt;
  const level = timeLevel(left);
  const Saved = failed.size ? AlertTriangle : busy ? Loader2 : CheckCircle2;
  return (
    <div className="sticky top-14 z-20 -mx-4 -mt-6 mb-5 bg-hero px-4 pb-3 pt-2.5 text-hero-foreground sm:mx-0 sm:mt-0 sm:rounded-2xl sm:px-5 lg:top-16">
      <div className="flex items-center justify-between gap-3">
        <p className="line-clamp-2 min-w-0 text-sm font-semibold leading-snug sm:text-base [&:lang(si)]:leading-normal">{title}</p>
        <div className={cn("flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xl font-bold tabular-nums", CLOCK[level])} role="timer" aria-live="off">
          <Clock className="size-5" /> {clock(left)}
        </div>
      </div>
      {/* Said once when it changes, not every second. */}
      <p role="status" className={cn(level !== "CALM" && "mt-1 text-right text-xs font-medium text-cta")}>{level !== "CALM" && p.lowTime[level]}</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden>
        <div className="h-full rounded-full bg-white transition-[width]" style={{ width: `${(answered / Math.max(1, total)) * 100}%` }} />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-3 text-xs">
        <p className="text-hero-foreground/85">{p.progress(answered, total)}</p>
        <p className={cn("flex items-center gap-1", failed.size ? "font-semibold text-cta" : "text-hero-foreground/85")}>
          <Saved className={cn("size-3.5 shrink-0", !failed.size && busy && "animate-spin")} aria-hidden /> <span>{failed.size ? p.notSaved(failed.size) : busy ? p.saving : p.allSaved}</span>
        </p>
      </div>
    </div>
  );
}

const CLOCK = { CALM: "bg-white/15", LOW: "bg-cta text-cta-foreground", LAST: "bg-white text-[#c92a2a]" };

/** The paper's buttons: in reach of the thumb on a phone (over the menu, which would leave the paper), under the paper on a laptop. */
export function AttemptActions({ children }: { children: ReactNode }) {
  return <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t bg-card px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 lg:static lg:mt-4 lg:border-0 lg:bg-transparent lg:p-0">{children}</div>;
}

/** Starting heights; the box grows with the text (rows are ignored by field-sizing). */
const SPACE_HEIGHT: Record<WritingSpace, string> = { SHORT: "min-h-20", MEDIUM: "min-h-48", LONG: "min-h-[28rem]" };

export function WrittenBox({ attempt, index, space }: { attempt: Attempt; index: number; space: WritingSpace }) {
  const s = useT().sheet;
  return (
    <Textarea
      value={(attempt.answers[index] ?? EMPTY_ANSWER).text}
      maxLength={MAX_WRITTEN_LENGTH}
      onChange={(e) => attempt.write(index, e.target.value)}
      onBlur={() => attempt.leave(index)}
      placeholder={s.writePlaceholder}
      aria-label={s.answerAria(index + 1)}
      className={cn("bg-background text-base leading-relaxed md:text-base", SPACE_HEIGHT[space])}
    />
  );
}

/** "Finish the exam?" and the cover shown while the paper is sent. */
export function FinishDialog({ attempt, open, onOpenChange, unanswered, sending }: { attempt: Attempt; open: boolean; onOpenChange: (open: boolean) => void; unanswered: number; sending: string }) {
  const p = useT().player;
  const { submitting } = attempt;
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{p.confirmTitle}</DialogTitle>
            <DialogDescription>
              {unanswered > 0 ? (
                <span className="flex items-start gap-2 text-destructive"><AlertTriangle className="mt-0.5 size-4 shrink-0" /> {p.unanswered(unanswered)}</span>
              ) : (
                p.allAnswered
              )}{" "}
              {p.cantChange}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="h-12 sm:h-10" onClick={() => onOpenChange(false)}>{p.keepGoing}</Button>
            <Button className="h-12 sm:h-10" onClick={() => { onOpenChange(false); attempt.submit(false); }} disabled={submitting}>{p.finish}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {submitting && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 backdrop-blur-sm">
          <p className="flex items-center gap-2 font-medium"><Loader2 className="animate-spin" /> {sending}</p>
        </div>
      )}
    </>
  );
}
