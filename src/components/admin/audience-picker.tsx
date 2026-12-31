"use client";

import { Check, Loader2, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Field } from "@/components/auth/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { Audience } from "@/lib/audience";
import { monthLabel } from "@/lib/months";
import { searchStudentsAction } from "@/lib/students/actions";
import type { StudentHit } from "@/lib/students/queries";
import { cn } from "@/lib/utils";
import type { AdminText } from "@/lib/i18n/admin";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

const CHOICES: { value: Audience; label: AdminText }[] = [
  { value: "PAID", label: "Batches" },
  { value: "STUDENTS", label: "Chosen students" },
  { value: "PUBLIC", label: "All students (free)" },
];
const HINTS: Record<Audience, AdminText> = {
  PAID: "Students with an active card for the month, in any of the batches you tick.",
  STUDENTS: "Only the students you tick can see it. They don't need a card.",
  PUBLIC: "Every student with an account.",
};

type Props = {
  legend: string;
  /** What is saved now, when editing. */
  saved?: { visibility: Audience; batchIds: string[]; students: StudentHit[]; month: string };
  batches: { id: string; title: string }[];
  months: string[];
  defaultMonth: string;
  errors: Record<string, string>;
  /** Other words for the free choice; null leaves it out. */
  free?: { label: string; hint: string } | null;
  onVisibility?: (v: Audience) => void;
  /** Shown under the chosen students. */
  studentsNote?: string;
};

/** "Who can open this?" (plan 0001 D-48, D-49). Kept in state, so a refused save loses nothing. */
export function AudiencePicker({ legend, saved, batches, months, defaultMonth, errors, free, onVisibility, studentsNote }: Props) {
  const tr = useTr();
  const tm = useMessage();
  const [visibility, setVisibility] = useState<Audience>(saved?.visibility ?? "PAID");
  const [batchIds, setBatchIds] = useState<string[]>(saved?.batchIds ?? []);
  const [students, setStudents] = useState<StudentHit[]>(saved?.students ?? []);
  const [month, setMonth] = useState(saved?.month || defaultMonth);
  const choices = CHOICES.filter((c) => c.value !== "PUBLIC" || free !== null);
  const choose = (v: Audience) => {
    setVisibility(v);
    onVisibility?.(v);
  };
  const toggleBatch = (id: string) => setBatchIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const toggleStudent = (s: StudentHit) => setStudents((list) => (list.some((x) => x.id === s.id) ? list.filter((x) => x.id !== s.id) : [...list, s]));

  return (
    <fieldset className="space-y-3">
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className={cn("grid gap-1 rounded-xl bg-muted p-1", choices.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        {choices.map((c) => (
          <button key={c.value} type="button" aria-pressed={visibility === c.value} onClick={() => choose(c.value)} className={cn("rounded-lg px-3 py-2 text-sm font-medium transition", visibility === c.value ? "bg-card shadow-sm" : "text-muted-foreground")}>
            {(c.value === "PUBLIC" && free?.label) || tr(c.label)}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{(visibility === "PUBLIC" && free?.hint) || tr(HINTS[visibility])}</p>
      <input type="hidden" name="visibility" value={visibility} />
      <input type="hidden" name="batchIds" value={batchIds.join(",")} />
      <input type="hidden" name="studentIds" value={students.map((s) => s.id).join(",")} />

      {visibility === "PAID" && (
        <div className="grid items-start gap-4 sm:grid-cols-[1.6fr_1fr]">
          <div className="space-y-1.5">
            <p className="text-sm font-medium leading-none">{tr("Batches")}{batchIds.length > 1 && <span className="font-normal text-muted-foreground"> · {tr("{n} chosen", { n: batchIds.length })}</span>}</p>
            {batches.length === 0 ? (
              <p className="rounded-xl border border-dashed px-3 py-4 text-sm text-muted-foreground">{tr("Create a batch first, in Batches.")}</p>
            ) : (
              <div className="max-h-64 divide-y overflow-auto rounded-xl border bg-card">
                {batches.map((b) => (
                  <Tick key={b.id} on={batchIds.includes(b.id)} onToggle={() => toggleBatch(b.id)}>{b.title}</Tick>
                ))}
              </div>
            )}
            {errors.batchIds && <p className="text-sm text-destructive">{tm(errors.batchIds)}</p>}
          </div>
          <Field id="month" label={tr("Month")} error={errors.month}>
            <NativeSelect id="month" name="month" value={month} onChange={(e) => setMonth(e.target.value)}>
              {[...new Set([...(saved?.month ? [saved.month] : []), ...months])].sort().map((m) => <option key={m} value={m}>{monthLabel(m, "long", tr.lang)}</option>)}
            </NativeSelect>
          </Field>
        </div>
      )}
      {visibility === "STUDENTS" && <StudentPicker students={students} onToggle={toggleStudent} error={errors.studentIds} note={studentsNote} />}
    </fieldset>
  );
}

function StudentPicker({ students, onToggle, error, note }: { students: StudentHit[]; onToggle: (s: StudentHit) => void; error?: string; note?: string }) {
  const tr = useTr();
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
      <Field id="student-search" label={tr("Find students")} error={error}>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          {/* Enter would save the whole form. */}
          <Input id="student-search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} placeholder={tr("Name, mobile, email or STU- code")} className="h-11 bg-card pl-9" autoComplete="off" aria-invalid={Boolean(error)} />
          {searching && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
        </div>
      </Field>
      {term.length >= 2 && found && (
        <div className="max-h-72 divide-y overflow-auto rounded-xl border bg-card">
          {found.hits.length === 0 && !searching && <p className="px-3 py-2.5 text-sm text-muted-foreground">{tr("No students found.")}</p>}
          {found.hits.map((h) => (
            <Tick key={h.id} on={students.some((s) => s.id === h.id)} onToggle={() => onToggle(h)}>
              {h.name}
              <span className="block text-xs font-normal text-muted-foreground"><span className="font-mono">{h.studentCode}</span> · {h.mobile}{h.school && ` · ${h.school}`}</span>
            </Tick>
          ))}
        </div>
      )}
      <div>
        <p className="text-sm font-medium">{students.length === 0 ? tr("No students chosen yet") : tr(students.length === 1 ? "{n} student chosen" : "{n} students chosen", { n: students.length })}</p>
        {students.length > 0 && (
          <ul className="mt-2 flex max-h-56 flex-wrap gap-2 overflow-auto">
            {students.map((s) => (
              <li key={s.id} className="flex items-center gap-1 rounded-full border bg-secondary/60 py-1 pl-3 pr-1 text-sm">
                {s.name} <span className="font-mono text-xs text-muted-foreground">{s.studentCode}</span>
                <button type="button" onClick={() => onToggle(s)} aria-label={tr("Remove {name}", { name: s.name })} className="grid size-6 place-items-center rounded-full hover:bg-muted"><X className="size-3.5" /></button>
              </li>
            ))}
          </ul>
        )}
        {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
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
