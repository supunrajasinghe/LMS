"use client";

import { Check, ExternalLink, Loader2, X, ZoomIn } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatMobile } from "@/lib/auth/fields";
import { approvePaymentAction, rejectPaymentAction } from "@/lib/cards/actions";
import type { PaymentRow } from "@/lib/cards/queries";
import { formatLkr, monthsText, dateTimeLabel } from "@/lib/months";
import { type AdminText, presetInEnglish } from "@/lib/i18n/admin";
import { useTr } from "@/lib/i18n/admin-client";
import { cn } from "@/lib/utils";
import { useMessage } from "@/lib/i18n/client";

const REASONS: AdminText[] = ["Slip is not readable", "Amount does not match the fee", "Payment not received in the account"];

function SlipCard({ p }: { p: PaymentRow }) {
  const tr = useTr();
  const tm = useMessage();
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [reason, setReason] = useState("");

  const run = (fn: () => Promise<{ error?: string }>, ok: string) =>
    start(async () => {
      const res = await fn();
      if (res.error) toast.error(tm(res.error));
      else toast.success(ok);
    });

  const src = `/api/files/slip/${p.id}`;
  const approve = (
    <Button className="h-12 flex-1 bg-success text-base text-success-foreground hover:bg-success/90" disabled={pending} onClick={() => run(() => approvePaymentAction(p.id), tr("Approved — {name}'s card is active.", { name: p.student?.name ?? "" }))}>
      {pending ? <Loader2 className="animate-spin" /> : <Check />} {tr("Approve")}
    </Button>
  );
  const check = <p className="rounded-lg bg-secondary px-3 py-2 text-sm">{tr("The slip should show {amount}.", { amount: formatLkr(p.amount) })}</p>;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border bg-card sm:flex-row">
      <Dialog open={zoomed} onOpenChange={setZoomed}>
        <DialogTrigger className="relative block h-64 shrink-0 bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/60 sm:h-auto sm:min-h-64 sm:w-52" title={tr("Open full size")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={tr("Bank slip from {name}", { name: p.student?.name ?? "" })} className="absolute inset-0 size-full object-contain p-2" />
          <span className="absolute bottom-2 right-2 grid size-10 place-items-center rounded-full border bg-card shadow-xs"><ZoomIn className="size-5" aria-hidden /></span>
        </DialogTrigger>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-3 p-4 sm:max-w-2xl" aria-describedby={undefined}>
          <DialogTitle className="pr-8 leading-snug">{p.student?.name}</DialogTitle>
          <div className="min-h-0 flex-1 overflow-auto rounded-lg bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="w-full" />
          </div>
          {check}
          <div className="flex gap-2">
            {approve}
            <Button variant="outline" className="h-12" asChild><a href={src} target="_blank" rel="noreferrer"><ExternalLink /> <span className="max-sm:sr-only">{tr("Open original")}</span></a></Button>
          </div>
        </DialogContent>
      </Dialog>
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <p className="text-lg font-bold leading-snug">{p.student?.name}</p>
        <p className="text-sm text-muted-foreground"><span className="whitespace-nowrap">{p.student?.studentCode}</span> · <span className="whitespace-nowrap">{formatMobile(p.student?.phoneNumber)}</span></p>
        <p className="mt-2 text-2xl font-bold tabular-nums">{formatLkr(p.amount)}</p>
        <p className="mt-1">
          <span className="font-medium">{monthsText(p.months, tr.lang)}</span>
          {p.months.length > 1 && <span className="ml-1.5 rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">{tr("{n} months", { n: p.months.length })}</span>}
        </p>
        <p className="text-sm text-muted-foreground">{p.batchTitle}</p>
        <p className="mb-3 text-sm text-muted-foreground">{tr("Sent {date}", { date: dateTimeLabel(p.createdAt, tr.lang) })}</p>

        {rejecting ? (
          <div className="space-y-2.5">
            <div className="grid gap-2">
              {REASONS.map((r) => (
                <button key={r} type="button" aria-pressed={reason === tr(r)} onClick={() => setReason(tr(r))} className={cn("min-h-11 rounded-lg border px-3 py-2 text-left text-sm leading-snug hover:bg-muted", reason === tr(r) && "border-primary bg-primary/10 font-medium text-primary")}>
                  {tr(r)}
                </button>
              ))}
            </div>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={tr("Reason the student will see")} aria-label={tr("Reason the student will see")} className="h-11" />
            <div className="flex flex-wrap gap-2">
              <Button variant="destructive" className="h-12 flex-1" disabled={pending || reason.trim().length < 3} onClick={() => run(() => rejectPaymentAction(p.id, presetInEnglish(tr, REASONS, reason)), tr("Slip rejected."))}>
                {pending && <Loader2 className="animate-spin" />} {tr("Reject slip")}
              </Button>
              <Button variant="ghost" className="h-12" onClick={() => setRejecting(false)}>{tr("Cancel")}</Button>
            </div>
          </div>
        ) : (
          <div className="mt-auto flex flex-wrap gap-2">
            {approve}
            <Button variant="outline" className="h-12" disabled={pending} onClick={() => setRejecting(true)}>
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
