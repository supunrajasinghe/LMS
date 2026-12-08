import { CheckCircle2, Clock, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/payments/auto-refresh";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { formatLkr, monthLabel, monthsText } from "@/lib/months";
import { findOwnOrder } from "@/lib/payhere/service";
import { payhereStatusText } from "@/lib/payhere/status";

export const metadata: Metadata = { title: "Payment" };

/**
 * Where PayHere sends the student back. The browser's return proves nothing:
 * we show what the notify (server-to-server) has recorded, and refresh until it lands.
 */
export default async function PaymentReturnPage({ searchParams }: PageProps<"/dashboard/payments/return">) {
  const user = await requireRole("STUDENT", "/dashboard/payments");
  const sp = await searchParams;
  const orderId = typeof sp.order === "string" ? sp.order : typeof sp.order_id === "string" ? sp.order_id : "";
  const order = await findOwnOrder(user.id, orderId);
  if (!order) notFound();

  const paid = order.status === "COMPLETED";
  const failed = order.status === "REJECTED";
  return (
    <>
      <PageHeader title="Online payment" description={`${order.batchTitle} · ${monthsText(order.months)} · ${formatLkr(order.amount)}`} />
      <div className="max-w-lg rounded-2xl border bg-card p-6 text-center">
        {paid ? (
          <>
            <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
            <p className="mt-3 text-lg font-semibold">Payment received</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {order.duplicate
                ? order.months.length > 1
                  ? "Some of these months were already paid, so the teacher will refund those. The rest are unlocked."
                  : "This month was already paid, so the teacher will refund this payment."
                : `${monthsText(order.months)} ${order.months.length > 1 ? "are" : "is"} unlocked. Your lessons and papers are ready.`}
            </p>
            <Button asChild className="mt-5">
              <Link href={`/dashboard/classes/${order.batchId}/${order.month}`}>Open {monthLabel(order.month, "short")}</Link>
            </Button>
          </>
        ) : failed ? (
          <>
            <XCircle className="mx-auto size-12 text-destructive" />
            <p className="mt-3 text-lg font-semibold">{payhereStatusText(order.payhereStatus)}</p>
            <p className="mt-1 text-sm text-muted-foreground">Nothing was unlocked. You can try again or send a bank slip.</p>
            <Button asChild variant="outline" className="mt-5">
              <Link href={`/dashboard/payments?batch=${order.batchId}&month=${order.month}`}>Back to payments</Link>
            </Button>
          </>
        ) : (
          <>
            <Clock className="mx-auto size-12 text-primary" />
            <p className="mt-3 text-lg font-semibold">Confirming your payment…</p>
            <p className="mt-1 text-sm text-muted-foreground">
              PayHere usually confirms within a minute. This page updates by itself — you can also come back later.
            </p>
            <AutoRefresh everyMs={3000} maxTimes={40} />
            <Button asChild variant="outline" className="mt-5">
              <Link href="/dashboard/payments">Back to payments</Link>
            </Button>
          </>
        )}
      </div>
    </>
  );
}
