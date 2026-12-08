import { Receipt } from "lucide-react";
import { formatLkr, monthLabel } from "@/lib/months";
import type { PaymentRow } from "@/lib/cards/queries";
import { METHOD_LABELS } from "@/models/Payment";
import { StatusBadge } from "./status-badge";

const dateFmt = new Intl.DateTimeFormat("en-LK", { day: "numeric", month: "short", timeZone: "Asia/Colombo" });

export function StudentPaymentList({ payments }: { payments: PaymentRow[] }) {
  if (payments.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center">
        <Receipt className="mx-auto size-7 text-muted-foreground" />
        <p className="mt-2 text-sm text-muted-foreground">No payments yet.</p>
      </div>
    );
  }
  return (
    <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
      {payments.map((p) => (
        <li key={p.id} className="px-4 py-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">{monthLabel(p.month)}</p>
              <p className="truncate text-sm text-muted-foreground">{p.batchTitle}</p>
            </div>
            <StatusBadge status={p.refundedAt ? "REFUNDED" : p.status} />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
            <span>{formatLkr(p.amount)}</span>
            <span>{METHOD_LABELS[p.method]}</span>
            <span>Sent {dateFmt.format(p.createdAt)}</span>
            {p.hasSlip && (
              <a href={`/api/files/slip/${p.id}`} target="_blank" rel="noreferrer" className="text-primary hover:underline">View slip</a>
            )}
          </div>
          {p.refundedAt && p.refundNote && (
            <p className="mt-2 rounded-md bg-muted px-2.5 py-1.5 text-sm text-muted-foreground">Refunded: {p.refundNote}</p>
          )}
          {p.status === "REJECTED" && p.rejectionReason && (
            <p className="mt-2 rounded-md bg-destructive/5 px-2.5 py-1.5 text-sm text-destructive">{p.rejectionReason}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
