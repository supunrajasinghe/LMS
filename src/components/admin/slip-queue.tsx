"use client";

import { Check, Loader2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMobile } from "@/lib/auth/fields";
import { approvePaymentAction, rejectPaymentAction } from "@/lib/cards/actions";
import type { PaymentRow } from "@/lib/cards/queries";
import { formatLkr, monthsText } from "@/lib/months";

const REASONS = ["Slip is not readable", "Amount does not match the fee", "Payment not received in the account"];
const dateFmt = new Intl.DateTimeFormat("en-LK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Colombo" });

function SlipCard({ p }: { p: PaymentRow }) {
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  const run = (fn: () => Promise<{ error?: string }>, ok: string) =>
    start(async () => {
      const res = await fn();
      if (res.error) toast.error(res.error);
      else toast.success(ok);
    });

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border bg-card sm:flex-row">
      <a href={`/api/files/slip/${p.id}`} target="_blank" rel="noreferrer" className="block shrink-0 bg-muted sm:w-48" title="Open full size">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/files/slip/${p.id}`} alt={`Bank slip from ${p.student?.name}`} className="h-48 w-full object-cover sm:h-full" />
      </a>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-semibold">{p.student?.name}</p>
            <p className="text-sm text-muted-foreground">
              <span className="font-mono">{p.student?.studentCode}</span> · {formatMobile(p.student?.phoneNumber)}
            </p>
          </div>
          <p className="text-lg font-semibold tabular-nums">{formatLkr(p.amount)}</p>
        </div>
        <p className="mt-2 text-sm">
          {p.batchTitle} · <span className="font-medium">{monthsText(p.months)}</span>
          {p.months.length > 1 && <span className="ml-1.5 rounded-md bg-highlight/30 px-1.5 py-0.5 text-xs font-medium">{p.months.length} months</span>}
        </p>
        <p className="text-xs text-muted-foreground">Sent {dateFmt.format(p.createdAt)}</p>

        {rejecting ? (
          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {REASONS.map((r) => (
                <button key={r} type="button" onClick={() => setReason(r)} className="rounded-full border px-2.5 py-1 text-xs hover:bg-muted">
                  {r}
                </button>
              ))}
            </div>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason the student will see" className="h-9" autoFocus />
            <div className="flex gap-2">
              <Button size="sm" variant="destructive" disabled={pending || reason.trim().length < 3} onClick={() => run(() => rejectPaymentAction(p.id, reason), "Slip rejected.")}>
                {pending && <Loader2 className="animate-spin" />} Reject slip
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setRejecting(false)}>Cancel</Button>
            </div>
          </div>
        ) : (
          <div className="mt-auto flex gap-2 pt-4">
            <Button size="sm" className="bg-success text-success-foreground hover:bg-success/90" disabled={pending} onClick={() => run(() => approvePaymentAction(p.id), `Approved — ${p.student?.name}'s card is active.`)}>
              {pending ? <Loader2 className="animate-spin" /> : <Check />} Approve
            </Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => setRejecting(true)}>
              <X /> Reject
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}

export function SlipQueue({ slips }: { slips: PaymentRow[] }) {
  if (slips.length === 0) {
    return <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">No slips waiting. 🎉</p>;
  }
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {slips.map((p) => <SlipCard key={p.id} p={p} />)}
    </div>
  );
}
