"use client";

import { Check, Loader2, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Field } from "@/components/auth/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { EditableExam } from "@/lib/exams/admin-queries";
import type { ExamVisibility } from "@/lib/exams/constants";
import { monthLabel } from "@/lib/months";
import { searchStudentsAction } from "@/lib/students/actions";
import type { StudentHit } from "@/lib/students/queries";
import { cn } from "@/lib/utils";

const CHOICES: { value: ExamVisibility; label: string; hint: string }[] = [
  { value: "PAID", label: "Batches", hint: "Students with an active card for the month, in any of the batches you tick." },
  { value: "STUDENTS", label: "Chosen students", hint: "Only the students you tick can see it. They don't need a card." },
  { value: "PUBLIC", label: "All students (free)", hint: "Every student with an account." },
];

type Props = {
  exam?: EditableExam;
  batches: { id: string; title: string }[];
  months: string[];
  month: string;
  errors: Record<string, string>;
};

/** "Who can open this paper?" (plan 0001 D-48). Kept in state, so a refused save loses nothing. */
export function AudiencePicker({ exam, batches, months, month, errors }: Props) {
  const [visibility, setVisibility] = useState<ExamVisibility>(exam?.visibility ?? "PAID");
  const [batchIds, setBatchIds] = useState<string[]>(exam?.batchIds ?? []);
  const [students, setStudents] = useState<StudentHit[]>(exam?.students ?? []);
  const toggleBatch = (id: string) => setBatchIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const toggleStudent = (s: StudentHit) => setStudents((list) => (list.some((x) => x.id === s.id) ? list.filter((x) => x.id !== s.id) : [...list, s]));

  return (
    <fieldset className="space-y-3">
      <legend className="mb-1.5 text-sm font-medium">Who can open this paper?</legend>
      <div className="grid gap-1 rounded-xl bg-muted p-1 sm:grid-cols-3">
        {CHOICES.map((c) => (
          <button key={c.value} type="button" aria-pressed={visibility === c.value} onClick={() => setVisibility(c.value)} className={cn("rounded-lg px-3 py-2 text-sm font-medium transition", visibility === c.value ? "bg-card shadow-sm" : "text-muted-foreground")}>
            {c.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{CHOICES.find((c) => c.value === visibility)!.hint}</p>
      <input type="hidden" name="visibility" value={visibility} />
      <input type="hidden" name="batchIds" value={batchIds.join(",")} />
      <input type="hidden" name="studentIds" value={students.map((s) => s.id).join(",")} />

      {visibility === "PAID" && (
        <div className="grid items-start gap-4 sm:grid-cols-[1.6fr_1fr]">
          <div className="space-y-1.5">
            <p className="text-sm font-medium leading-none">Batches{batchIds.length > 1 && <span className="font-normal text-muted-foreground"> · {batchIds.length} chosen</span>}</p>
            {batches.length === 0 ? (
              <p className="rounded-xl border border-dashed px-3 py-4 text-sm text-muted-foreground">Create a batch first, in Batches.</p>
            ) : (
              <div className="max-h-64 divide-y overflow-auto rounded-xl border bg-card">
                {batches.map((b) => (
                  <Tick key={b.id} on={batchIds.includes(b.id)} onToggle={() => toggleBatch(b.id)}>{b.title}</Tick>
                ))}
              </div>
            )}
            {errors.batchIds && <p className="text-sm text-destructive">{errors.batchIds}</p>}
          </div>
          <Field id="month" label="Month" error={errors.month}>
            <NativeSelect id="month" name="month" defaultValue={month}>
              {[...new Set([...(exam?.month ? [exam.month] : []), ...months])].sort().map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </NativeSelect>
          </Field>
        </div>
      )}
      {visibility === "STUDENTS" && <StudentPicker students={students} onToggle={toggleStudent} error={errors.studentIds} started={(exam?.attempts ?? 0) > 0} />}
    </fieldset>
  );
}

function StudentPicker({ students, onToggle, error, started }: { students: StudentHit[]; onToggle: (s: StudentHit) => void; error?: string; started: boolean }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; hits: StudentHit[] } | null>(null);
  const term = q.trim();
  useEffect(() => {
    if (term.length < 2) return;
    let current = true;
    const timer = setTimeout(async () => {
      const hits = await searchStudentsAction(term).catch(() => []);
      if (current) setFound({ q: term, hits });
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [term]);
  const searching = term.length >= 2 && found?.q !== term;

  return (
    <div className="space-y-3">
      <Field id="student-search" label="Find students" error={error}>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          {/* Enter would save the whole paper. */}
          <Input id="student-search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} placeholder="Name, mobile, email or STU- code" className="h-11 bg-card pl-9" autoComplete="off" aria-invalid={Boolean(error)} />
          {searching && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
        </div>
      </Field>
      {term.length >= 2 && found && (
        <div className="max-h-72 divide-y overflow-auto rounded-xl border bg-card">
          {found.hits.length === 0 && !searching && <p className="px-3 py-2.5 text-sm text-muted-foreground">No students found.</p>}
          {found.hits.map((h) => (
            <Tick key={h.id} on={students.some((s) => s.id === h.id)} onToggle={() => onToggle(h)}>
              {h.name}
              <span className="block text-xs font-normal text-muted-foreground"><span className="font-mono">{h.studentCode}</span> · {h.mobile}{h.school && ` · ${h.school}`}</span>
            </Tick>
          ))}
        </div>
      )}
      <div>
        <p className="text-sm font-medium">{students.length === 0 ? "No students chosen yet" : `${students.length} student${students.length === 1 ? "" : "s"} chosen`}</p>
        {students.length > 0 && (
          <ul className="mt-2 flex max-h-56 flex-wrap gap-2 overflow-auto">
            {students.map((s) => (
              <li key={s.id} className="flex items-center gap-1 rounded-full border bg-secondary/60 py-1 pl-3 pr-1 text-sm">
                {s.name} <span className="font-mono text-xs text-muted-foreground">{s.studentCode}</span>
                <button type="button" onClick={() => onToggle(s)} aria-label={`Remove ${s.name}`} className="grid size-6 place-items-center rounded-full hover:bg-muted"><X className="size-3.5" /></button>
              </li>
            ))}
          </ul>
        )}
        {started && <p className="mt-2 text-xs text-muted-foreground">A student who already started this paper keeps it, even when removed here.</p>}
      </div>
    </div>
  );
}

function Tick({ on, onToggle, children }: { on: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} onClick={onToggle} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm font-medium hover:bg-muted/50">
      <span className={cn("grid size-5 shrink-0 place-items-center rounded-[5px] border border-muted-foreground/40 transition", on && "border-primary bg-primary text-primary-foreground")}>{on && <Check className="size-3.5" />}</span>
      <span className="min-w-0 flex-1">{children}</span>
    </button>
  );
}
