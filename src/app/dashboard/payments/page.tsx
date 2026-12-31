import { Landmark } from "lucide-react";
import type { Metadata } from "next";
import { SlipForm } from "@/components/payments/slip-form";
import { StudentPaymentList } from "@/components/payments/payment-list";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import { listBatches } from "@/lib/batches/queries";
import { listStudentPayments } from "@/lib/cards/queries";
import { payableMonths } from "@/lib/months";
import { payhereEnabled } from "@/lib/payhere/config";
import { getSite } from "@/lib/settings/site";
import { getSiteT, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).titles.payments };
}

export default async function PaymentsPage({ searchParams }: PageProps<"/dashboard/payments">) {
  const user = await requireRole("STUDENT", "/dashboard/payments");
  const [site, t] = await Promise.all([getSite(), getT()]);
  const p = t.payments;
  const sp = await searchParams;
  const [batches, payments] = await Promise.all([listBatches({ activeOnly: true }), listStudentPayments(user.id)]);
  const months = payableMonths();
  const initialMonth = typeof sp.month === "string" && months.includes(sp.month) ? sp.month : undefined;
  const payOnline = payhereEnabled();
  const cancelled = typeof sp.cancelled === "string";
  const initialBatch = typeof sp.batch === "string" && batches.some((b) => b.id === sp.batch) ? sp.batch : undefined;

  return (
    <>
      <PageHeader
        title={p.title}
        description={payOnline ? p.descOnline : p.descSlip}
      />
      {cancelled && (
        <p className="mb-4 rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          {p.cancelled}
        </p>
      )}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <section className="space-y-4">
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="mb-4 font-semibold">{payOnline ? p.payForMonth : p.sendSlip}</h2>
            {batches.length === 0 ? (
              <p className="text-sm text-muted-foreground">{p.noBatches}</p>
            ) : (
              <SlipForm
                batches={batches.map((b) => ({ id: b.id, title: b.title, monthlyFee: b.monthlyFee }))}
                months={months}
                initialBatch={initialBatch}
                initialMonth={initialMonth}
                payOnline={payOnline}
              />
            )}
          </div>
          <div className="flex gap-3 rounded-2xl border bg-secondary/60 p-4 text-sm">
            <Landmark className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <p className="font-medium">{p.depositTo}</p>
              <p className="text-muted-foreground">
                {site.bank.bank}, {site.bank.branch} · {site.bank.accountName}
                <br />
                {p.account} <span className="font-mono font-medium text-foreground">{site.bank.accountNumber}</span>
              </p>
              <p className="mt-1.5 text-muted-foreground">
                {p.codeBefore} <span className="font-mono font-medium text-foreground">{user.studentCode}</span> {p.codeAfter}
              </p>
            </div>
          </div>
        </section>
        <section>
          <h2 className="mb-3 font-semibold">{p.history}</h2>
          <StudentPaymentList payments={payments} />
        </section>
      </div>
    </>
  );
}
