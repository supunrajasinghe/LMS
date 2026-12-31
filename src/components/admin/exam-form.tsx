"use client";

import { ArrowDown, ArrowUp, CheckCircle2, ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { useActionState, useState } from "react";
import { Field } from "@/components/auth/field";
import { FormAlert } from "@/components/auth/form-alert";
import { AudiencePicker } from "@/components/admin/audience-picker";
import { KindPicker } from "@/components/admin/kind-picker";
import { SheetBuilder } from "@/components/admin/sheet-builder";
import { FileUpload } from "@/components/uploads/file-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveExamAction } from "@/lib/exams/admin-actions";
import type { EditableExam } from "@/lib/exams/admin-queries";
import { MAX_OPTIONS, MIN_OPTIONS, OPTION_LETTERS, type ExamType } from "@/lib/exams/constants";
import { sheetTotal, type SheetKind } from "@/lib/exams/sheet";
import type { ActionState } from "@/lib/forms/state";
import { cn } from "@/lib/utils";
import type { AdminText } from "@/lib/i18n/admin";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

type Q = {
  uid: string;
  questionText: string;
  questionImageR2Key: string | null;
  /** Index in the saved exam, for previewing a saved picture. */
  savedIndex: number | null;
  options: string[];
  kind: SheetKind;
  correct: number[];
  /** Text while typing. */
  marks: string;
  explanation: string;
};

let seq = 0;
const PLACEHOLDERS: Record<ExamType, { title: AdminText; instructions: AdminText; minutes: string }> = {
  MCQ: { title: "Unit 3 — MCQ paper", instructions: "Choose the best answer.", minutes: "60" },
  ESSAY: { title: "December structured paper", instructions: "Answer any four questions. Write your student code on every page.", minutes: "180" },
  SHEET: { title: "Term test 1 — Paper I", instructions: "Use the printed question paper. Fill in your answers here.", minutes: "60" },
};
const uid = () => `q${++seq}`;
const blankQuestion = (): Q => ({
  uid: uid(),
  questionText: "",
  questionImageR2Key: null,
  savedIndex: null,
  options: ["", "", "", "", ""],
  kind: "SINGLE",
  correct: [],
  marks: "1",
  explanation: "",
});

type Props = {
  type: ExamType;
  exam?: EditableExam;
  batches: { id: string; title: string }[];
  months: string[];
  defaultMonth: string;
};

export function ExamForm({ type, exam, batches, months, defaultMonth }: Props) {
  const tr = useTr();
  const tm = useMessage();
  const [state, action, pending] = useActionState<ActionState, FormData>(saveExamAction, {});
  const v = state.values ?? {};
  const err = state.fieldErrors ?? {};
  const locked = (exam?.attempts ?? 0) > 0; // questions frozen once students sat it
  const [questions, setQuestions] = useState<Q[]>(() =>
    exam?.questions.length
      ? exam.questions.map((q, i) => ({ ...q, marks: String(q.marks), uid: uid(), savedIndex: i }))
      : type === "MCQ"
        ? [blankQuestion()]
        : [],
  );
  const [paper, setPaper] = useState<{ key: string; fileName: string } | null>(
    exam?.paperKey ? { key: exam.paperKey, fileName: exam.paperFileName } : null,
  );

  const update = (i: number, patch: Partial<Q>) => setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  const move = (i: number, d: -1 | 1) =>
    setQuestions((qs) => {
      const next = [...qs];
      const j = i + d;
      if (j < 0 || j >= next.length) return qs;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const changeKind = (i: number, kind: SheetKind) => {
    const q = questions[i];
    // A question saved as written has no options to go back to.
    update(i, { kind, options: q.options.length ? q.options : blankQuestion().options, correct: kind === "SINGLE" ? q.correct.slice(0, 1) : q.correct });
  };
  const toggleCorrect = (i: number, option: number) => {
    const { kind, correct } = questions[i];
    if (kind === "SINGLE") return update(i, { correct: [option] });
    update(i, { correct: correct.includes(option) ? correct.filter((c) => c !== option) : [...correct, option] });
  };

  const payload = JSON.stringify(
    questions.map((q) => ({
      questionText: q.questionText,
      questionImageR2Key: q.questionImageR2Key,
      kind: q.kind,
      options: q.kind === "WRITTEN" ? [] : q.options,
      correct: q.kind === "WRITTEN" ? [] : q.correct,
      marks: Number(q.marks),
      explanation: q.explanation,
    })),
  );
  const val = (k: keyof EditableExam, fallback = "") => v[k] ?? (exam ? String(exam[k] ?? "") : fallback);

  return (
    <form action={action} className="space-y-6" noValidate>
      <FormAlert message={state.error} />
      {exam && <input type="hidden" name="id" value={exam.id} />}
      <input type="hidden" name="type" value={type} />

      <section className="space-y-4 rounded-2xl border bg-card p-5">
        <Field id="title" label={type === "SHEET" ? tr("Paper name") : tr("Title")} error={err.title}>
          <Input id="title" name="title" defaultValue={val("title")} placeholder={tr(PLACEHOLDERS[type].title)} className="h-11 bg-card" aria-invalid={Boolean(err.title)} />
        </Field>
        <Field id="instructions" label={tr("Instructions (optional)")}>
          <Textarea id="instructions" name="instructions" defaultValue={val("instructions")} rows={2} className="bg-card" placeholder={tr(PLACEHOLDERS[type].instructions)} />
        </Field>
        <AudiencePicker
          legend={tr("Who can open this paper?")}
          saved={exam}
          batches={batches}
          months={months}
          defaultMonth={defaultMonth}
          errors={err}
          studentsNote={exam?.attempts ? tr("A student who already started this paper keeps it, even when removed here.") : undefined}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="durationMinutes" label={type === "ESSAY" ? tr("Suggested time (minutes)") : tr("Time limit (minutes)")} error={err.durationMinutes}>
            <Input id="durationMinutes" name="durationMinutes" inputMode="numeric" defaultValue={val("durationMinutes", PLACEHOLDERS[type].minutes)} className="h-11 bg-card" />
          </Field>
          {type === "ESSAY" && (
            <Field id="totalMarks" label={tr("Total marks")} error={err.totalMarks}>
              <Input id="totalMarks" name="totalMarks" inputMode="numeric" defaultValue={val("totalMarks", "100")} className="h-11 bg-card" aria-invalid={Boolean(err.totalMarks)} />
            </Field>
          )}
        </div>
        {type !== "ESSAY" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="opensAt" label={type === "SHEET" ? tr("Opens") : tr("Opens (optional)")} error={err.opensAt}>
              <Input id="opensAt" name="opensAt" type="datetime-local" defaultValue={val("opensAt")} className="h-11 bg-card" aria-invalid={Boolean(err.opensAt)} />
            </Field>
            <Field id="closesAt" label={type === "SHEET" ? tr("Closes") : tr("Closes (optional)")} error={err.closesAt}>
              <Input id="closesAt" name="closesAt" type="datetime-local" defaultValue={val("closesAt")} className="h-11 bg-card" aria-invalid={Boolean(err.closesAt)} />
            </Field>
            <p className="text-xs text-muted-foreground sm:col-span-2">{tr("Sri Lanka time. Students can start only between these times, and see their marks and the right answers after it closes.")}{type === "MCQ" && ` ${tr("Leave both empty to let students start any time and see their marks at once.")}`}</p>
          </div>
        )}
        {type === "ESSAY" && (
          <Field id="paperKey" label={tr("Question paper")} error={err.paperKey}>
            {paper ? (
              <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
                <CheckCircle2 className="size-5 text-success" />
                <p className="min-w-0 flex-1 truncate text-sm font-medium">{paper.fileName}</p>
                <button type="button" onClick={() => setPaper(null)} className="grid size-8 place-items-center rounded-md hover:bg-muted" aria-label={tr("Replace paper")}><X className="size-4" /></button>
              </div>
            ) : (
              <FileUpload intent="exam-paper" accept=".pdf,image/*" label={tr("Upload the question paper (PDF)")} hint={tr("Up to 30 MB")} invalid={Boolean(err.paperKey)} onChange={(r) => setPaper(r ? { key: r.key, fileName: r.fileName } : null)} />
            )}
            <input type="hidden" name="paperKey" value={paper?.key ?? ""} />
            <input type="hidden" name="paperFileName" value={paper?.fileName ?? ""} />
          </Field>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isPublished" defaultChecked={v.isPublished ? v.isPublished === "on" : (exam?.isPublished ?? false)} className="size-4 accent-[var(--primary)]" />
          {tr("Published — students can see and sit it")}
        </label>
      </section>

      {type === "MCQ" && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{tr("Questions")} ({questions.length}) <span className="font-normal text-muted-foreground">· {tr("{n} marks", { n: sheetTotal(questions.map((q) => ({ marks: Number(q.marks) || 0 }))) })}</span></h2>
            {locked && <p className="text-sm text-muted-foreground">{tr("{n} attempt(s) — questions are locked.", { n: exam!.attempts })}</p>}
          </div>
          {err.questions && <p className="rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">{tm(err.questions)}</p>}
          <input type="hidden" name="questions" value={payload} />
          {questions.map((q, i) => (
            <fieldset key={q.uid} disabled={locked} className="rounded-2xl border bg-card p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <legend className="text-sm font-semibold text-primary">{tr("Question {n}", { n: i + 1 })}</legend>
                <div className="flex gap-1">
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={tr("Move up")}><ArrowUp /></Button>
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => move(i, 1)} disabled={i === questions.length - 1} aria-label={tr("Move down")}><ArrowDown /></Button>
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))} disabled={questions.length === 1} aria-label={tr("Delete question {n}", { n: i + 1 })}><Trash2 /></Button>
                </div>
              </div>
              <Textarea value={q.questionText} onChange={(e) => update(i, { questionText: e.target.value })} rows={2} placeholder={tr("Question text (English or සිංහල)")} className="bg-card" aria-label={tr("Question {n} text", { n: i + 1 })} />

              <div className="mt-3">
                {q.questionImageR2Key && q.savedIndex !== null && exam ? (
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/files/exam/${exam.id}?q=${q.savedIndex}`} alt="" className="h-20 rounded-lg border object-contain" />
                    <Button type="button" variant="ghost" size="sm" onClick={() => update(i, { questionImageR2Key: null, savedIndex: null })}><X /> {tr("Remove picture")}</Button>
                  </div>
                ) : q.questionImageR2Key === "" ? null : (
                  <details className="group" open={Boolean(q.questionImageR2Key)}>
                    <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm text-primary"><ImagePlus className="size-4" /> {tr("Add a picture")}</summary>
                    <div className="mt-2 max-w-sm">
                      <FileUpload intent="question-image" accept="image/*" compress label={tr("Choose a diagram or photo")} onChange={(r) => update(i, { questionImageR2Key: r?.key ?? null, savedIndex: null })} />
                    </div>
                  </details>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <KindPicker label={tr("Question {n} kind", { n: i + 1 })} value={q.kind} onChange={(kind) => changeKind(i, kind)} />
                <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Input inputMode="decimal" value={q.marks} onChange={(e) => update(i, { marks: e.target.value })} className="h-9 w-16 bg-card text-center" aria-label={tr("Question {n} marks", { n: i + 1 })} /> {tr("marks")}
                </label>
              </div>
              {q.kind === "WRITTEN" ? (
                <p className="mt-3 text-sm text-muted-foreground">{tr("Students write a short answer. You mark it in Marking.")}</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {q.options.map((opt, oi) => (
                    <div key={oi} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleCorrect(i, oi)}
                        className={cn("grid size-9 shrink-0 place-items-center border text-sm font-semibold transition", q.kind === "MULTI" ? "rounded-lg" : "rounded-full", q.correct.includes(oi) ? "border-success bg-success text-success-foreground" : "hover:border-success/60")}
                        aria-label={tr("Question {n}: mark option {option} correct", { n: i + 1, option: OPTION_LETTERS[oi] })}
                        aria-pressed={q.correct.includes(oi)}
                      >
                        {OPTION_LETTERS[oi]}
                      </button>
                      <Input value={opt} onChange={(e) => update(i, { options: q.options.map((o, k) => (k === oi ? e.target.value : o)) })} placeholder={tr("Option {option}", { option: OPTION_LETTERS[oi] })} className="h-10 bg-card" aria-label={tr("Question {n} option {option}", { n: i + 1, option: OPTION_LETTERS[oi] })} />
                      {q.options.length > MIN_OPTIONS && oi === q.options.length - 1 && (
                        <Button type="button" variant="ghost" size="icon-sm" onClick={() => update(i, { options: q.options.slice(0, -1), correct: q.correct.filter((c) => c !== oi) })} aria-label={tr("Question {n}: remove last option", { n: i + 1 })}><X /></Button>
                      )}
                    </div>
                  ))}
                  {q.options.length < MAX_OPTIONS && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => update(i, { options: [...q.options, ""] })}><Plus /> {tr("Option {option}", { option: OPTION_LETTERS[q.options.length] })}</Button>
                  )}
                  <p className="text-xs text-muted-foreground">{q.kind === "MULTI" ? tr("Tap every right letter. Students get the marks only when they choose exactly these.") : tr("Tap a letter to mark the correct answer.")}</p>
                </div>
              )}
              <Textarea value={q.explanation} onChange={(e) => update(i, { explanation: e.target.value })} rows={2} placeholder={q.kind === "WRITTEN" ? tr("Model answer, shown with the results (optional)") : tr("Explanation shown after the exam (optional)")} className="mt-3 bg-card" aria-label={tr(q.kind === "WRITTEN" ? "Question {n} model answer" : "Question {n} explanation", { n: i + 1 })} />
            </fieldset>
          ))}
          {!locked && (
            <Button type="button" variant="outline" onClick={() => setQuestions((qs) => [...qs, blankQuestion()])}><Plus /> {tr("Add question")}</Button>
          )}
        </section>
      )}

      {type === "SHEET" && <SheetBuilder initial={exam?.sheet ?? []} initialSections={exam?.sections ?? []} locked={locked} error={err.sheet} sectionsError={err.sections} />}

      <div className="sticky bottom-[calc(3.85rem+env(safe-area-inset-bottom))] z-20 lg:bottom-0 -mx-4 flex gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <Button type="submit" disabled={pending} className="h-11">
          {pending && <Loader2 className="animate-spin" />} {exam ? tr("Save changes") : type === "SHEET" ? tr("Create answer sheet") : tr("Create exam")}
        </Button>
      </div>
    </form>
  );
}
