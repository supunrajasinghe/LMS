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
import { translateMessage } from "@/lib/i18n";
import { getLang, getSiteT, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).titles.payReturn };
}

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

  const [t, lang] = await Promise.all([getT(), getLang()]);
  const r = t.payReturn;
  const range = monthsText(order.months, lang);
  const paid = order.status === "COMPLETED";
  const failed = order.status === "REJECTED";
  return (
    <>
      <PageHeader title={r.title} description={`${order.batchTitle} · ${range} · ${formatLkr(order.amount)}`} />
      <div className="max-w-lg rounded-2xl border bg-card p-6 text-center">
        {paid ? (
          <>
            <CheckCircle2 className="mx-auto size-12 text-success" />
            <p className="mt-3 text-lg font-semibold">{r.received}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {order.duplicate
                ? order.months.length > 1
                  ? r.dupMany
                  : r.dupOne
                : r.unlocked(range, order.months.length > 1)}
            </p>
            <Button asChild className="mt-5">
              <Link href={`/dashboard/classes/${order.batchId}/${order.month}`}>{r.open(monthLabel(order.month, "short", lang))}</Link>
            </Button>
          </>
        ) : failed ? (
          <>
            <XCircle className="mx-auto size-12 text-destructive" />
            <p className="mt-3 text-lg font-semibold">{translateMessage(t, payhereStatusText(order.payhereStatus))}</p>
            <p className="mt-1 text-sm text-muted-foreground">{r.failedBody}</p>
            <Button asChild variant="outline" className="mt-5">
              <Link href={`/dashboard/payments?batch=${order.batchId}&month=${order.month}`}>{r.back}</Link>
            </Button>
          </>
        ) : (
          <>
            <Clock className="mx-auto size-12 text-primary" />
            <p className="mt-3 text-lg font-semibold">{r.confirming}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {r.confirmingBody}
            </p>
            <AutoRefresh everyMs={3000} maxTimes={40} />
            <Button asChild variant="outline" className="mt-5">
              <Link href="/dashboard/payments">{r.back}</Link>
            </Button>
          </>
        )}
      </div>
    </>
  );
}
