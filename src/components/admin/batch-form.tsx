"use client";

import { Loader2 } from "lucide-react";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Field } from "@/components/auth/field";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveBatchAction } from "@/lib/batches/actions";
import type { BatchRow } from "@/lib/batches/queries";
import type { ActionState } from "@/lib/forms/state";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

export function BatchForm({ batch }: { batch?: BatchRow }) {
  const tm = useMessage();
  const tr = useTr();
  const [state, action, pending] = useActionState<ActionState, FormData>(saveBatchAction, {});
  const err = state.fieldErrors ?? {};
  // After a successful create the form starts empty again.
  const v = state.ok ? {} : (state.values ?? {});
  useEffect(() => {
    if (state.ok && state.message) toast.success(tm(state.message));
  }, [state, tm]);
  const val = (k: keyof BatchRow) => v[k] ?? (batch ? String(batch[k]) : "");
  return (
    <form key={JSON.stringify(state)} action={action} className="space-y-4" noValidate>
      <FormAlert message={state.error} />
      {batch && <input type="hidden" name="id" value={batch.id} />}
      <Field id="title" label={tr("Batch name")} error={err.title}>
        <Input id="title" name="title" defaultValue={val("title")} placeholder={tr("2027 A/L Theory")} className="h-10 bg-card" aria-invalid={Boolean(err.title)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="examYear" label={tr("A/L year")} error={err.examYear}>
          <Input id="examYear" name="examYear" inputMode="numeric" defaultValue={val("examYear")} placeholder="2027" className="h-10 bg-card" aria-invalid={Boolean(err.examYear)} />
        </Field>
        <Field id="monthlyFee" label={tr("Monthly fee (Rs)")} error={err.monthlyFee}>
          <Input id="monthlyFee" name="monthlyFee" inputMode="numeric" defaultValue={val("monthlyFee")} placeholder="2500" className="h-10 bg-card" aria-invalid={Boolean(err.monthlyFee)} />
        </Field>
      </div>
      <Field id="description" label={tr("Description")} error={err.description}>
        <Textarea id="description" name="description" defaultValue={val("description")} rows={3} className="bg-card" placeholder={tr("Day, time, hall or online…")} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={v.isActive ? v.isActive === "on" : (batch?.isActive ?? true)} className="size-4 accent-[var(--primary)]" />
        {tr("Active — students can see it and pay for it")}
      </label>
      <Button type="submit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} {batch ? tr("Save changes") : tr("Create batch")}
      </Button>
    </form>
  );
}
