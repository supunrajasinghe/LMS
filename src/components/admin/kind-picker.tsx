"use client";

import type { SheetKind } from "@/lib/exams/sheet";
import { cn } from "@/lib/utils";
import type { AdminText } from "@/lib/i18n/admin";
import { useTr } from "@/lib/i18n/admin-client";

const KINDS: { kind: SheetKind; label: AdminText }[] = [
  { kind: "SINGLE", label: "One answer" },
  { kind: "MULTI", label: "Several" },
  { kind: "WRITTEN", label: "Written" },
];

export const pill = (on: boolean) => cn("rounded-md px-2.5 py-1 text-xs font-medium transition disabled:opacity-60", on ? "bg-card shadow-sm" : "text-muted-foreground");

/** How a question is answered, in the MCQ and answer-sheet builders. */
export function KindPicker({ label, value, disabled, onChange }: { label: string; value: SheetKind | null; disabled?: boolean; onChange: (kind: SheetKind) => void }) {
  const tr = useTr();
  return (
    <div className="flex rounded-lg bg-muted p-0.5" role="group" aria-label={label}>
      {KINDS.map((k) => (
        <button key={k.kind} type="button" disabled={disabled} aria-pressed={value === k.kind} onClick={() => onChange(k.kind)} className={pill(value === k.kind)}>{tr(k.label)}</button>
      ))}
    </div>
  );
}
