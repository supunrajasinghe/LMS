"use client";

import { AlertTriangle, Clock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { MAX_WRITTEN_LENGTH, type WritingSpace } from "@/lib/exams/sheet";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { EMPTY_ANSWER, type Attempt } from "./use-attempt";

function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(sec).padStart(2, "0")}`;
}

/** Title, progress, save state and the time left; stays in view while scrolling. */
export function AttemptBar({ attempt, title, answered, total }: { attempt: Attempt; title: string; answered: number; total: number }) {
  const p = useT().player;
  const { failed, busy, left } = attempt;
  return (
    <div className="sticky top-14 z-20 -mx-4 mb-4 flex items-center justify-between gap-3 border-b bg-background/95 px-4 py-2.5 backdrop-blur sm:mx-0 sm:rounded-xl sm:border lg:top-16">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{title}</p>
        <p className={cn("text-xs text-muted-foreground", failed.size > 0 && "text-destructive")}>
          {p.progress(answered, total)} · {failed.size ? p.notSaved(failed.size) : busy ? p.saving : p.allSaved}
        </p>
      </div>
      <div className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-lg font-semibold tabular-nums", left < 5 * 60_000 ? "bg-destructive/10 text-destructive" : "bg-secondary")} role="timer" aria-live="off">
        <Clock className="size-4" /> {clock(left)}
      </div>
    </div>
  );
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
            <Button variant="outline" onClick={() => onOpenChange(false)}>{p.keepGoing}</Button>
            <Button onClick={() => { onOpenChange(false); attempt.submit(false); }} disabled={submitting}>{p.finish}</Button>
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
