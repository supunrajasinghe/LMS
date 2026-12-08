"use client";

import { Loader2 } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/auth/field";
import { FormAlert } from "@/components/auth/form-alert";
import { FileUpload } from "@/components/uploads/file-upload";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { submitSlipAction } from "@/lib/cards/actions";
import type { ActionState } from "@/lib/forms/state";
import { formatLkr, monthLabel } from "@/lib/months";
import type { UploadResult } from "@/lib/uploads/client";

type Props = {
  batches: { id: string; title: string; monthlyFee: number }[];
  months: string[];
  initialBatch?: string;
  initialMonth?: string;
};

export function SlipForm(props: Props) {
  const [state, action, pending] = useActionState<ActionState, FormData>(submitSlipAction, {});
  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);
  return <SlipFields key={state.ok ? `ok-${state.id}` : "form"} {...props} state={state} action={action} pending={pending} />;
}

function SlipFields({
  batches,
  months,
  initialBatch,
  initialMonth,
  state,
  action,
  pending,
}: Props & { state: ActionState; action: (f: FormData) => void; pending: boolean }) {
  const v = state.ok ? {} : (state.values ?? {});
  const err = state.fieldErrors ?? {};
  const [batchId, setBatchId] = useState(v.batchId || initialBatch || (batches.length === 1 ? batches[0].id : ""));
  const [slip, setSlip] = useState<UploadResult | null>(null);
  const fee = batches.find((b) => b.id === batchId)?.monthlyFee;

  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert message={state.error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="batchId" label="Batch" error={err.batchId}>
          <NativeSelect id="batchId" name="batchId" value={batchId} onChange={(e) => setBatchId(e.target.value)} aria-invalid={Boolean(err.batchId)}>
            <option value="" disabled>Choose batch</option>
            {batches.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
          </NativeSelect>
        </Field>
        <Field id="month" label="Month" error={err.month}>
          <NativeSelect id="month" name="month" defaultValue={v.month || initialMonth || months[1]} aria-invalid={Boolean(err.month)}>
            {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </NativeSelect>
        </Field>
      </div>
      {fee !== undefined && (
        <p className="rounded-lg bg-secondary px-3 py-2 text-sm">
          Class fee: <span className="font-semibold">{formatLkr(fee)}</span>
        </p>
      )}
      <Field id="slipKey" label="Bank slip photo" error={err.slipKey}>
        <FileUpload
          intent="slip"
          accept="image/*"
          compress
          capture
          label="Take a photo or choose from gallery"
          hint="Make sure the amount, date and reference are readable"
          invalid={Boolean(err.slipKey)}
          onChange={setSlip}
        />
        <input type="hidden" name="slipKey" value={slip?.key ?? ""} />
      </Field>
      <Button type="submit" className="h-11 w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Send slip for approval
      </Button>
    </form>
  );
}
