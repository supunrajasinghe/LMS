"use client";

import { Check, Loader2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMobile } from "@/lib/auth/fields";
import { approvePaymentAction, rejectPaymentAction } from "@/lib/cards/actions";
import type { PaymentRow } from "@/lib/cards/queries";
import { formatLkr, monthsText, dateTimeLabel } from "@/lib/months";
import { type AdminText, presetInEnglish } from "@/lib/i18n/admin";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

const REASONS: AdminText[] = ["Slip is not readable", "Amount does not match the fee", "Payment not received in the account"];
function SlipCard({ p }: { p: PaymentRow }) {
  const tr = useTr();
  const tm = useMessage();
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  const run = (fn: () => Promise<{ error?: string }>, ok: string) =>
    start(async () => {
      const res = await fn();
      if (res.error) toast.error(tm(res.error));
      else toast.success(ok);
    });

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border bg-card sm:flex-row">
      <a href={`/api/files/slip/${p.id}`} target="_blank" rel="noreferrer" className="block shrink-0 bg-muted sm:w-48" title={tr("Open full size")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/files/slip/${p.id}`} alt={tr("Bank slip from {name}", { name: p.student?.name ?? "" })} className="h-48 w-full object-cover sm:h-full" />
      </a>
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold">{p.student?.name}</p>
            <p className="text-sm text-muted-foreground">
              <span className="font-mono">{p.student?.studentCode}</span> · {formatMobile(p.student?.phoneNumber)}
            </p>
          </div>
          <p className="shrink-0 text-lg font-semibold tabular-nums">{formatLkr(p.amount)}</p>
        </div>
        <p className="mt-2 text-sm">
          {p.batchTitle} · <span className="font-medium">{monthsText(p.months, tr.lang)}</span>
          {p.months.length > 1 && <span className="ml-1.5 rounded-md bg-highlight/30 px-1.5 py-0.5 text-xs font-medium">{tr("{n} months", { n: p.months.length })}</span>}
        </p>
        <p className="text-xs text-muted-foreground">{tr("Sent {date}", { date: dateTimeLabel(p.createdAt, tr.lang) })}</p>

        {rejecting ? (
          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {REASONS.map((r) => (
                <button key={r} type="button" onClick={() => setReason(tr(r))} className="rounded-full border px-2.5 py-1 text-xs hover:bg-muted">
                  {tr(r)}
                </button>
              ))}
            </div>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={tr("Reason the student will see")} className="h-9" autoFocus />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="destructive" disabled={pending || reason.trim().length < 3} onClick={() => run(() => rejectPaymentAction(p.id, presetInEnglish(tr, REASONS, reason)), tr("Slip rejected."))}>
                {pending && <Loader2 className="animate-spin" />} {tr("Reject slip")}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setRejecting(false)}>{tr("Cancel")}</Button>
            </div>
          </div>
        ) : (
          <div className="mt-auto flex flex-wrap gap-2 pt-4">
            <Button size="sm" className="bg-success text-success-foreground hover:bg-success/90" disabled={pending} onClick={() => run(() => approvePaymentAction(p.id), tr("Approved — {name}'s card is active.", { name: p.student?.name ?? "" }))}>
              {pending ? <Loader2 className="animate-spin" /> : <Check />} {tr("Approve")}
            </Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => setRejecting(true)}>
              <X /> {tr("Reject")}
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}

export function SlipQueue({ slips }: { slips: PaymentRow[] }) {
  const tr = useTr();
  if (slips.length === 0) {
    return <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">{tr("No slips waiting. 🎉")}</p>;
  }
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {slips.map((p) => <SlipCard key={p.id} p={p} />)}
    </div>
  );
}
