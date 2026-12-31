"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { markWrittenAction } from "@/lib/exams/marking-actions";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

export type WrittenItem = { questionIndex: number; text: string; modelAnswer: string; question: string; section: string; imageUrl: string | null; max: number; marks: number | null };

/** Marks for each written answer of an answer sheet, plus one comment for the student. */
export function WrittenForm({ submissionId, items, feedback: savedFeedback, nextId }: { submissionId: string; items: WrittenItem[]; feedback: string; nextId: string | null }) {
  const tr = useTr();
  const tm = useMessage();
  const router = useRouter();
  const [marks, setMarks] = useState<Record<number, string>>(() => Object.fromEntries(items.map((i) => [i.questionIndex, i.marks === null ? "" : String(i.marks)])));
  const [feedback, setFeedback] = useState(savedFeedback);
  const [pending, start] = useTransition();

  const valid = (i: WrittenItem) => {
    const raw = marks[i.questionIndex].trim();
    const value = Number(raw);
    return raw !== "" && Number.isFinite(value) && value >= 0 && value <= i.max;
  };
  const allValid = items.every(valid);

  function save(goNext: boolean) {
    start(async () => {
      const res = await markWrittenAction({ submissionId, feedback, marks: items.map((i) => ({ questionIndex: i.questionIndex, marks: Number(marks[i.questionIndex]) })) });
      if (res.error) return void toast.error(tm(res.error));
      toast.success(tr(res.final ? "Marks saved." : "Marks saved. The final score shows once the answer key is complete."));
      if (goNext && nextId) router.push(`/admin/submissions/${nextId}`);
      else router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {items.map((i) => {
        const id = `marks-${i.questionIndex}`;
        return (
          <article key={i.questionIndex} className="rounded-2xl border bg-card p-4 sm:p-5">
            <p className="text-sm font-semibold text-primary">{i.section && `${i.section} · `}{tr("Question {n}", { n: i.questionIndex + 1 })}</p>
            {i.question && <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{i.question}</p>}
            {i.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={i.imageUrl} alt="" className="mt-2 max-h-56 rounded-lg border object-contain" />
            )}
            <p className="mt-2 whitespace-pre-wrap break-words">{i.text}</p>
            {i.modelAnswer && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-secondary px-3 py-2 text-sm"><span className="font-medium">{tr("Model answer:")} </span>{i.modelAnswer}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Label htmlFor={id}>{tr("Marks")}</Label>
              <Input id={id} inputMode="decimal" value={marks[i.questionIndex]} onChange={(e) => setMarks((m) => ({ ...m, [i.questionIndex]: e.target.value }))} className="h-10 w-20 bg-card text-center font-semibold" aria-invalid={marks[i.questionIndex] !== "" && !valid(i)} aria-label={tr("Question {n} marks", { n: i.questionIndex + 1 })} />
              <span className="text-muted-foreground">/ {i.max}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => setMarks((m) => ({ ...m, [i.questionIndex]: "0" }))}>0</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setMarks((m) => ({ ...m, [i.questionIndex]: String(i.max) }))}>{tr("Full marks")}</Button>
            </div>
            {marks[i.questionIndex] !== "" && !valid(i) && <p className="mt-1 text-sm text-destructive">{tr("Between 0 and {max}.", { max: i.max })}</p>}
          </article>
        );
      })}
      <div className="space-y-1.5">
        <Label htmlFor="feedback">{tr("Feedback to the student (optional)")}</Label>
        <Textarea id="feedback" value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={3} className="bg-card" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => save(true)} disabled={!allValid || pending} className="h-11">{pending && <Loader2 className="animate-spin" />} {nextId ? tr("Save & next") : tr("Save marks")}</Button>
        {nextId && <Button variant="outline" onClick={() => save(false)} disabled={!allValid || pending} className="h-11">{tr("Save")}</Button>}
      </div>
    </div>
  );
}
