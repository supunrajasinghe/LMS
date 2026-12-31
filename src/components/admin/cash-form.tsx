"use client";

import { Loader2, Search, UserRound, X } from "lucide-react";
import { useActionState, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Field } from "@/components/auth/field";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { markCashAction } from "@/lib/cards/actions";
import type { ActionState } from "@/lib/forms/state";
import { formatLkr, monthLabel, monthSpan, monthsText } from "@/lib/months";
import { MonthCountSelect } from "@/components/payments/month-count";
import { searchStudentsAction } from "@/lib/students/actions";
import type { StudentHit } from "@/lib/students/queries";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

type Props = { batches: { id: string; title: string; monthlyFee: number }[]; months: string[]; defaultMonth: string };

export function CashForm(props: Props) {
  const tm = useMessage();
  const [state, action, pending] = useActionState<ActionState, FormData>(markCashAction, {});
  useEffect(() => {
    if (state.ok && state.message) toast.success(tm(state.message));
  }, [state, tm]);
  return <CashFields key={state.ok ? `ok-${state.id}` : "form"} {...props} state={state} action={action} pending={pending} />;
}

function CashFields({
  batches,
  months,
  defaultMonth,
  state,
  action,
  pending,
}: Props & { state: ActionState; action: (f: FormData) => void; pending: boolean }) {
  const tr = useTr();
  const v = state.values ?? {};
  const err = state.fieldErrors ?? {};
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<StudentHit[]>([]);
  const [student, setStudent] = useState<StudentHit | null>(null);
  const [searching, startSearch] = useTransition();
  const [batchId, setBatchId] = useState(v.batchId ?? "");

  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => startSearch(async () => setHits(await searchStudentsAction(q))), 250);
    return () => clearTimeout(t);
  }, [q]);

  const [month, setMonth] = useState(v.month || defaultMonth);
  const [count, setCount] = useState(1);
  const monthly = batches.find((b) => b.id === batchId)?.monthlyFee;
  const fee = monthly === undefined ? undefined : monthly * count;

  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert message={state.error} />
      <Field id="student-search" label={tr("Student")} error={err.studentId}>
        {student ? (
          <div className="flex items-center gap-3 rounded-lg border bg-secondary/60 px-3 py-2.5">
            <UserRound className="size-5 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{student.name}</p>
              <p className="text-xs text-muted-foreground"><span className="font-mono">{student.studentCode}</span> · {student.mobile} · {student.school}</p>
            </div>
            <button type="button" onClick={() => setStudent(null)} aria-label={tr("Change student")} className="grid size-8 place-items-center rounded-md hover:bg-muted"><X className="size-4" /></button>
          </div>
        ) : (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="student-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Name, mobile, email or STU- code")} className="h-12 bg-card pl-9" autoComplete="off" />
            {searching && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
            {q.trim().length >= 2 && !searching && (
              <ul className="absolute z-10 mt-1 max-h-72 w-full overflow-auto rounded-lg border bg-popover shadow-lg">
                {hits.length === 0 ? (
                  <li className="px-3 py-2.5 text-sm text-muted-foreground">{tr("No students found.")}</li>
                ) : (
                  hits.map((h) => (
                    <li key={h.id}>
                      <button type="button" onClick={() => { setStudent(h); setQ(""); setHits([]); }} className="w-full px-3 py-2 text-left hover:bg-muted">
                        <p className="text-sm font-medium">{h.name}</p>
                        <p className="text-xs text-muted-foreground"><span className="font-mono">{h.studentCode}</span> · {h.mobile}</p>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>
        )}
        <input type="hidden" name="studentId" value={student?.id ?? ""} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field id="cash-batch" label={tr("Batch")} error={err.batchId}>
            <NativeSelect id="cash-batch" name="batchId" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="" disabled>{tr("Choose batch")}</option>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
            </NativeSelect>
          </Field>
        </div>
        <Field id="cash-month" label={count > 1 ? tr("From") : tr("Month")} error={err.month}>
          <NativeSelect id="cash-month" name="month" value={month} onChange={(e) => setMonth(e.target.value)}>
            {months.map((m) => <option key={m} value={m}>{monthLabel(m, "long", tr.lang)}</option>)}
          </NativeSelect>
        </Field>
        <Field id="cash-count" label={tr("How many months")} error={err.count}>
          <MonthCountSelect id="cash-count" value={count} onChange={setCount} />
        </Field>
      </div>
      <Field id="notes" label={tr("Note (optional)")} error={err.notes}>
        <Input id="notes" name="notes" placeholder={tr("e.g. Receipt #142")} className="h-11 bg-card" />
      </Field>
      <Button type="submit" disabled={pending || !student} className="h-auto min-h-12 w-full whitespace-normal py-2 text-base">
        {pending && <Loader2 className="animate-spin" />} {fee === undefined
          ? tr("Mark paid in cash")
          : count > 1
            ? tr("Mark {fee} paid in cash for {months}", { fee: formatLkr(fee), months: monthsText(monthSpan(month, count), tr.lang) })
            : tr("Mark {fee} paid in cash", { fee: formatLkr(fee) })}
      </Button>
    </form>
  );
}
