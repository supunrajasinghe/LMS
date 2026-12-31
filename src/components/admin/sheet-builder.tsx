"use client";

import { Minus, Plus, X } from "lucide-react";
import { useState } from "react";
import { KindPicker, pill } from "@/components/admin/kind-picker";
import { Field } from "@/components/auth/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_OPTIONS, MIN_OPTIONS } from "@/lib/exams/constants";
import { MAX_SECTIONS, MAX_SHEET_QUESTIONS, WRITING_SPACES, missingKey, optionLabel, sheetTotal, type SheetKind, type SheetQuestion, type SheetSection, type WritingSpace } from "@/lib/exams/sheet";
import { cn } from "@/lib/utils";
import type { AdminText } from "@/lib/i18n/admin";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

/** Marks stay text while the teacher types ("1." on the way to "1.5"). */
type Row = Omit<SheetQuestion, "marks"> & { marks: string; space: WritingSpace };
/** `from`: the section's first question number, as typed. */
type SectionRow = { uid: number; title: string; from: string };

const SPACE_LABELS: Record<WritingSpace, AdminText> = { SHORT: "Short", MEDIUM: "Medium", LONG: "Long" };

const OPTION_COUNTS = Array.from({ length: MAX_OPTIONS - MIN_OPTIONS + 1 }, (_, i) => MIN_OPTIONS + i);

function SpacePicker({ label, value, onChange, className }: { label: string; value: WritingSpace | null; onChange: (space: WritingSpace) => void; className?: string }) {
  const tr = useTr();
  return (
    <div className={cn("flex rounded-lg bg-muted p-0.5", className)} role="group" aria-label={label}>
      {WRITING_SPACES.map((s) => (
        <button key={s} type="button" aria-pressed={value === s} onClick={() => onChange(s)} className={cn(pill(value === s), "flex-1")}>{tr(SPACE_LABELS[s])}</button>
      ))}
    </div>
  );
}

/**
 * Lays out an answer sheet and its key (plan 0001 D-38). `locked`: students
 * already opened the paper, so only the key, the section names and the writing
 * spaces can change (D-41, D-43).
 */
export function SheetBuilder({ initial, initialSections, locked, error, sectionsError }: { initial: SheetQuestion[]; initialSections: SheetSection[]; locked: boolean; error?: string; sectionsError?: string }) {
  const tr = useTr();
  const tm = useMessage();
  const [options, setOptions] = useState(() => initial.find((q) => q.kind !== "WRITTEN")?.optionCount ?? 5);
  // What new questions get; null when the paper mixes kinds.
  const [kind, setKind] = useState<SheetKind | null>(() => (initial.every((q) => q.kind === (initial[0]?.kind ?? "SINGLE")) ? (initial[0]?.kind ?? "SINGLE") : null));
  const [space, setSpace] = useState<WritingSpace>(() => initial.find((q) => q.space)?.space ?? "MEDIUM");
  const [marks, setMarks] = useState(() => String(initial[0]?.marks ?? 1));
  const [count, setCount] = useState(() => String(initial.length || 10));
  const blank = (): Row => ({ kind: kind ?? "SINGLE", optionCount: options, marks, correct: [], modelAnswer: "", space });
  // Rows past `count` are kept, so typing "50" over "30" never loses the key.
  const [rows, setRows] = useState<Row[]>(() => (initial.length ? initial.map((q) => ({ ...q, marks: String(q.marks), space: q.space ?? space })) : Array.from({ length: 10 }, blank)));

  const [sections, setSections] = useState<SectionRow[]>(() => initialSections.map((x, i) => ({ uid: i, title: x.title, from: String(x.start + 1) })));

  const n = Math.min(MAX_SHEET_QUESTIONS, Math.max(0, Math.floor(Number(count)) || 0));
  const shown = rows.slice(0, n);
  const payload = shown.map((r) => ({ ...r, marks: Number(r.marks) }));
  const missing = missingKey(shown);

  const update = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const resize = (r: Row, optionCount: number): Row => ({ ...r, optionCount, correct: r.correct.filter((c) => c < optionCount) });

  function changeCount(value: string) {
    setCount(value);
    const want = Math.min(MAX_SHEET_QUESTIONS, Math.floor(Number(value)) || 0);
    setRows((rs) => (want > rs.length ? [...rs, ...Array.from({ length: want - rs.length }, blank)] : rs));
  }

  // Going to Written keeps the options and the key here, in case the teacher goes back; the server drops them.
  const withKind = (r: Row, to: SheetKind): Row => ({ ...r, kind: to, optionCount: r.optionCount || options, correct: to === "SINGLE" ? r.correct.slice(0, 1) : r.correct });
  const changeKind = (i: number, to: SheetKind) => {
    update(i, withKind(rows[i], to));
    if (to !== kind) setKind(null);
  };
  const changeAllKinds = (to: SheetKind) => {
    setKind(to);
    setRows((rs) => rs.map((r) => withKind(r, to)));
  };

  const updateSection = (uid: number, patch: Partial<SectionRow>) => setSections((xs) => xs.map((x) => (x.uid === uid ? { ...x, ...patch } : x)));
  const addSection = () =>
    setSections((xs) => {
      const letter = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").find((l) => !xs.some((x) => x.title.trim() === tr("Section {letter}", { letter: l }))) ?? "";
      return [...xs, { uid: Math.max(-1, ...xs.map((x) => x.uid)) + 1, title: tr("Section {letter}", { letter }), from: xs.length ? "" : "1" }];
    });
  const headingAt = new Map(sections.map((x) => [Number(x.from) - 1, x.title.trim()]));

  function toggleKey(i: number, option: number) {
    const r = rows[i];
    const on = r.correct.includes(option);
    if (r.kind === "SINGLE") return update(i, { correct: on ? [] : [option] });
    update(i, { correct: on ? r.correct.filter((c) => c !== option) : [...r.correct, option].sort((a, b) => a - b) });
  }

  return (
    <section className="space-y-4">
      <input type="hidden" name="sheet" value={JSON.stringify(payload)} />
      <input type="hidden" name="sections" value={JSON.stringify(sections.map(({ title, from }) => ({ title, from })))} />
      <div className="space-y-4 rounded-2xl border bg-card p-5">
        <div>
          <h2 className="font-semibold">{tr("Answer sheet")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {locked ? tr("Students already opened this paper, so its questions can't change. You can still change the answer key, the sections and the writing spaces. Saving marks their papers again.") : tr("Set every question at once here, then change single questions below.")}
          </p>
        </div>
        <fieldset disabled={locked} className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-sm font-medium">{tr("How students answer")}</span>
          <KindPicker label={tr("Kind for every question")} value={kind} onChange={changeAllKinds} />
          {kind === null && <span className="text-xs text-muted-foreground">{tr("Mixed")}</span>}
        </fieldset>
        <fieldset disabled={locked} className="grid gap-4 sm:grid-cols-3">
          <Field id="sheetCount" label={tr("Number of questions")}>
            <Input id="sheetCount" inputMode="numeric" value={count} onChange={(e) => changeCount(e.target.value)} className="h-11 bg-card" />
          </Field>
          {kind === "WRITTEN" ? (
            <div className="space-y-1.5">
              <p className="text-sm font-medium leading-none">{tr("Writing space for each")}</p>
              <SpacePicker label={tr("Writing space for each")} value={space} onChange={(to) => { setSpace(to); setRows((rs) => rs.map((r) => ({ ...r, space: to }))); }} className="h-11 rounded-xl p-1" />
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="text-sm font-medium leading-none" id="sheetOptionsLabel">{tr("Options for each")}</p>
              <div className="flex h-11 items-center gap-1 rounded-xl bg-muted p-1" role="group" aria-labelledby="sheetOptionsLabel">
                {OPTION_COUNTS.map((c) => (
                  <button key={c} type="button" aria-pressed={options === c} onClick={() => { setOptions(c); setRows((rs) => rs.map((r) => (r.kind === "WRITTEN" ? r : resize(r, c)))); }} className={cn(pill(options === c), "h-full flex-1 text-sm")}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}
          <Field id="sheetMarks" label={tr("Marks for each")}>
            <Input id="sheetMarks" inputMode="decimal" value={marks} onChange={(e) => { setMarks(e.target.value); setRows((rs) => rs.map((r) => ({ ...r, marks: e.target.value }))); }} className="h-11 bg-card" />
          </Field>
        </fieldset>
        <p className="text-sm">
          <span className="font-semibold tabular-nums">{n}</span> {tr(n === 1 ? "question" : "questions")} · <span className="font-semibold tabular-nums">{sheetTotal(payload) || 0}</span> {tr("marks")}
          {shown.some((r) => r.kind !== "WRITTEN") && (missing.length === 0 ? <span className="text-success"> · {tr("answer key complete")}</span> : <span className="text-muted-foreground"> · {tr("{n} without a right answer yet", { n: missing.length })}</span>)}
        </p>
      </div>

      <div className="space-y-3 rounded-2xl border bg-card p-5">
        <div>
          <h2 className="font-semibold">{tr("Sections (optional)")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{tr("Headings on the answer sheet, the same as on your question paper. Each section runs until the next one starts.")}</p>
        </div>
        {sections.map((x, i) => (
          <div key={x.uid} className="flex items-center gap-2">
            <Input value={x.title} maxLength={100} onChange={(e) => updateSection(x.uid, { title: e.target.value })} placeholder={tr("Section name")} className="h-10 min-w-0 flex-1 bg-card" aria-label={tr("Section {n} name", { n: i + 1 })} />
            <label className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground">
              <span><span className="hidden sm:inline">{tr("starts at question")}</span><span className="sm:hidden">{tr("from Q")}</span></span>
              <Input inputMode="numeric" value={x.from} onChange={(e) => updateSection(x.uid, { from: e.target.value })} className="h-10 w-14 bg-card px-1 text-center" aria-label={tr("Section {n} first question", { n: i + 1 })} />
            </label>
            <Button type="button" variant="ghost" size="icon-sm" onClick={() => setSections((xs) => xs.filter((y) => y.uid !== x.uid))} aria-label={tr("Remove section {n}", { n: i + 1 })}><X /></Button>
          </div>
        ))}
        {sectionsError && <p className="text-sm text-destructive">{tm(sectionsError)}</p>}
        {sections.length < MAX_SECTIONS && <Button type="button" variant="outline" size="sm" onClick={addSection}><Plus /> {tr("Add section")}</Button>}
      </div>

      {error && <p className="rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">{tm(error)}</p>}
      <p className="text-sm text-muted-foreground">{shown.some((r) => r.kind !== "WRITTEN") ? tr("Tap the numbers to set the right answers. You can also do this after the exam: marks appear once the key is complete.") : tr("You mark the written answers in Marking.")}<span className="sm:hidden"> {tr("The box on the right is the question’s marks.")}</span></p>

      <ol className="divide-y overflow-hidden rounded-2xl border bg-card">
        {shown.map((r, i) => (
          <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-2.5 px-4 py-3 sm:gap-x-4" aria-label={tr("Question {n}", { n: i + 1 })}>
            {headingAt.get(i) && <p className="-mx-4 -mt-3 w-[calc(100%+2rem)] border-b bg-secondary px-4 py-2 text-sm font-semibold">{headingAt.get(i)}</p>}
            <span className="w-6 font-semibold tabular-nums text-primary">{i + 1}</span>
            <KindPicker label={tr("Question {n} kind", { n: i + 1 })} value={r.kind} disabled={locked} onChange={(kind) => changeKind(i, kind)} />
            <label className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground sm:order-last">
              <Input inputMode="decimal" disabled={locked} value={r.marks} onChange={(e) => update(i, { marks: e.target.value })} className="h-8 w-12 bg-card px-1 text-center sm:w-14" aria-label={tr("Question {n} marks", { n: i + 1 })} /> <span className="hidden sm:inline">{tr("marks")}</span>
            </label>
            {r.kind === "WRITTEN" ? (
              <>
                <SpacePicker label={tr("Question {n} writing space", { n: i + 1 })} value={r.space} onChange={(to) => update(i, { space: to })} />
                <Input value={r.modelAnswer} onChange={(e) => update(i, { modelAnswer: e.target.value })} maxLength={1000} placeholder={tr("Model answer")} className="h-9 w-full bg-card sm:w-auto sm:flex-1" aria-label={tr("Question {n} model answer", { n: i + 1 })} />
              </>
            ) : (
              <div className="flex w-full items-center gap-1.5 sm:w-auto">
                {Array.from({ length: r.optionCount }, (_, o) => (
                  <button key={o} type="button" aria-pressed={r.correct.includes(o)} aria-label={tr("Question {n}: {option} is right", { n: i + 1, option: optionLabel(o) })} onClick={() => toggleKey(i, o)} className={cn("grid size-9 place-items-center border text-sm font-semibold transition", r.kind === "MULTI" ? "rounded-lg" : "rounded-full", r.correct.includes(o) ? "border-success bg-success text-success-foreground" : "hover:border-success/60")}>
                    {optionLabel(o)}
                  </button>
                ))}
                {!locked && (
                  <span className="ml-1 flex">
                    <Button type="button" variant="ghost" size="icon-sm" disabled={r.optionCount <= MIN_OPTIONS} onClick={() => update(i, resize(r, r.optionCount - 1))} aria-label={tr("Question {n}: one option less", { n: i + 1 })}><Minus /></Button>
                    <Button type="button" variant="ghost" size="icon-sm" disabled={r.optionCount >= MAX_OPTIONS} onClick={() => update(i, resize(r, r.optionCount + 1))} aria-label={tr("Question {n}: one option more", { n: i + 1 })}><Plus /></Button>
                  </span>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
