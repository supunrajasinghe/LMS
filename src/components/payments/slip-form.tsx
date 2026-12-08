"use client";

import { CreditCard, Loader2 } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/auth/field";
import { FormAlert } from "@/components/auth/form-alert";
import { FileUpload } from "@/components/uploads/file-upload";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { submitSlipAction } from "@/lib/cards/actions";
import { startPayhereAction } from "@/lib/payhere/actions";
import type { ActionState } from "@/lib/forms/state";
import { useLang, useMessage, useT } from "@/lib/i18n/client";
import { formatLkr, monthLabel, monthSpan, monthsText } from "@/lib/months";
import { MonthCountSelect } from "./month-count";
import type { UploadResult } from "@/lib/uploads/client";

type Props = {
  batches: { id: string; title: string; monthlyFee: number }[];
  months: string[];
  initialBatch?: string;
  initialMonth?: string;
  /** Show "Pay online" (PayHere configured, D-19). */
  payOnline?: boolean;
};

export function SlipForm(props: Props) {
  const [state, action, pending] = useActionState<ActionState, FormData>(submitSlipAction, {});
  const tm = useMessage();
  useEffect(() => {
    if (state.ok && state.message) toast.success(tm(state.message));
  }, [state, tm]);
  return <SlipFields key={state.ok ? `ok-${state.id}` : "form"} {...props} state={state} action={action} pending={pending} />;
}

function SlipFields({
  batches,
  months,
  initialBatch,
  initialMonth,
  payOnline,
  state,
  action,
  pending,
}: Props & { state: ActionState; action: (f: FormData) => void; pending: boolean }) {
  const v = state.ok ? {} : (state.values ?? {});
  const err = state.fieldErrors ?? {};
  const [batchId, setBatchId] = useState(v.batchId || initialBatch || (batches.length === 1 ? batches[0].id : ""));
  const [month, setMonth] = useState(v.month || initialMonth || months[1]);
  const [count, setCount] = useState(Number(v.count) || 1);
  const [slip, setSlip] = useState<UploadResult | null>(null);
  const [paying, setPaying] = useState(false);
  const t = useT();
  const lang = useLang();
  const s = t.slip;
  const [payError, setPayError] = useState<string | null>(null);
  const monthly = batches.find((b) => b.id === batchId)?.monthlyFee;
  const fee = monthly === undefined ? undefined : monthly * count;

  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert message={state.error} />
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <Field id="batchId" label={s.batch} error={err.batchId}>
            <NativeSelect id="batchId" name="batchId" value={batchId} onChange={(e) => setBatchId(e.target.value)} aria-invalid={Boolean(err.batchId)}>
              <option value="" disabled>{s.chooseBatch}</option>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
            </NativeSelect>
          </Field>
        </div>
        <Field id="month" label={count > 1 ? s.from : s.month} error={err.month}>
          <NativeSelect id="month" name="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-invalid={Boolean(err.month)}>
            {months.map((m) => <option key={m} value={m}>{monthLabel(m, "short", lang)}</option>)}
          </NativeSelect>
        </Field>
        <Field id="count" label={s.howMany} error={err.count}>
          <MonthCountSelect id="count" value={count} onChange={setCount} />
        </Field>
      </div>
      {fee !== undefined && monthly !== undefined && (
        <p className="rounded-lg bg-secondary px-3 py-2 text-sm">
          {s.fee} <span className="font-semibold">{formatLkr(fee)}</span>
          {count > 1 && (
            <span className="text-muted-foreground">
              {" "}({count} × {formatLkr(monthly)}) {s.feeFor} <span className="font-medium text-foreground">{monthsText(monthSpan(month, count), lang)}</span>
            </span>
          )}
        </p>
      )}
      {payOnline && (
        <div className="space-y-2">
          <FormAlert message={payError ?? undefined} />
          <Button
            type="button"
            className="h-11 w-full"
            disabled={!batchId || paying}
            onClick={async () => {
              setPayError(null);
              setPaying(true);
              const res = await startPayhereAction(batchId, month, count);
              if (!res.ok) {
                setPayError(res.error);
                setPaying(false);
                return;
              }
              postToPayhere(res.form.action, res.form.fields);
            }}
          >
            {paying ? <Loader2 className="animate-spin" /> : <CreditCard />} {s.payOnline(fee !== undefined ? formatLkr(fee) : "")}
          </Button>
          <p className="text-center text-xs text-muted-foreground">{s.payhereNote}</p>
          <div className="flex items-center gap-3 pt-2 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" /> {s.orSlip} <span className="h-px flex-1 bg-border" />
          </div>
        </div>
      )}
      <Field id="slipKey" label={s.slipPhoto} error={err.slipKey}>
        <FileUpload
          intent="slip"
          accept="image/*"
          compress
          capture
          label={s.slipLabel}
          hint={s.slipHint}
          invalid={Boolean(err.slipKey)}
          onChange={setSlip}
        />
        <input type="hidden" name="slipKey" value={slip?.key ?? ""} />
      </Field>
      <Button type="submit" variant={payOnline ? "outline" : "default"} className="h-11 w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} {s.send}
      </Button>
    </form>
  );
}

/** PayHere takes a classic form POST; build one and submit it. */
function postToPayhere(action: string, fields: Record<string, string>) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = action;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}
