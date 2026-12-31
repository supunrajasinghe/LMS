"use client";

import { Loader2, RotateCcw } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { refundPaymentAction, restoreCardAction, revokeCardAction } from "@/lib/cards/actions";
import { type AdminText, presetInEnglish } from "@/lib/i18n/admin";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

type Result = Promise<{ error?: string }>;

function useRun() {
  const tm = useMessage();
  const [pending, start] = useTransition();
  const run = (fn: () => Result, ok: string, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.error) toast.error(tm(res.error));
      else {
        toast.success(ok);
        after?.();
      }
    });
  return { pending, run };
}

/** A small button that opens a reason box before doing something the student will notice. */
function ReasonAction({
  label,
  confirm,
  placeholder,
  presets,
  done,
  action,
}: {
  label: string;
  confirm: string;
  placeholder: string;
  presets: AdminText[];
  done: string;
  action: (note: string) => Result;
}) {
  const tr = useTr();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const { pending, run } = useRun();
  if (!open) {
    return (
      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive" onClick={() => setOpen(true)}>
        {label}
      </Button>
    );
  }
  return (
    <div className="mt-2 w-full space-y-2 rounded-lg border bg-muted/40 p-2.5">
      <div className="flex flex-wrap gap-1.5">
        {presets.map((r) => (
          <button key={r} type="button" onClick={() => setNote(tr(r))} className="rounded-full border bg-card px-2.5 py-1 text-xs hover:bg-muted">
            {tr(r)}
          </button>
        ))}
      </div>
      <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={placeholder} className="h-9 bg-card" autoFocus maxLength={300} />
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="destructive"
          disabled={pending || note.trim().length < 3}
          onClick={() => run(() => action(presetInEnglish(tr, presets, note)), done, () => setOpen(false))}
        >
          {pending && <Loader2 className="animate-spin" />} {confirm}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>{tr("Cancel")}</Button>
      </div>
    </div>
  );
}

export function RevokeCardButton({ cardId }: { cardId: string }) {
  const tr = useTr();
  return (
    <ReasonAction
      label={tr("Revoke")}
      confirm={tr("Revoke access")}
      placeholder={tr("Why (kept for your records)")}
      presets={["Payment reversed", "Marked by mistake", "Left the class"]}
      done={tr("Access revoked.")}
      action={(note) => revokeCardAction(cardId, note)}
    />
  );
}

export function RestoreCardButton({ cardId }: { cardId: string }) {
  const tr = useTr();
  const { pending, run } = useRun();
  return (
    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" disabled={pending} onClick={() => run(() => restoreCardAction(cardId), tr("Access restored."))}>
      {pending ? <Loader2 className="animate-spin" /> : <RotateCcw />} {tr("Restore")}
    </Button>
  );
}

export function RefundPaymentButton({ paymentId }: { paymentId: string }) {
  const tr = useTr();
  return (
    <ReasonAction
      label={tr("Mark refunded")}
      confirm={tr("Mark refunded")}
      placeholder={tr("How the money went back")}
      presets={["Paid twice — refunded", "Refunded in cash", "Refunded through PayHere"]}
      done={tr("Marked refunded; the month is locked again.")}
      action={(note) => refundPaymentAction(paymentId, note)}
    />
  );
}
