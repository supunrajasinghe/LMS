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

export const metadata: Metadata = { title: "Payments" };

export default async function PaymentsPage({ searchParams }: PageProps<"/dashboard/payments">) {
  const user = await requireRole("STUDENT", "/dashboard/payments");
  const site = await getSite();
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
        title="Payments"
        description={payOnline ? "Pay for one month or several at once online, or send a bank slip for the teacher to approve." : "Pay for one month or several at once, then send the slip. Your months unlock once it's approved."}
      />
      {cancelled && (
        <p className="mb-4 rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          The online payment was cancelled — nothing was charged. You can try again or send a bank slip.
        </p>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_1fr]">
        <section className="space-y-4">
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="mb-4 font-semibold">{payOnline ? "Pay for a month" : "Send a bank slip"}</h2>
            {batches.length === 0 ? (
              <p className="text-sm text-muted-foreground">No batches are taking payments right now.</p>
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
              <p className="font-medium">Deposit to</p>
              <p className="text-muted-foreground">
                {site.bank.bank}, {site.bank.branch} · {site.bank.accountName}
                <br />
                Account <span className="font-mono font-medium text-foreground">{site.bank.accountNumber}</span>
              </p>
              <p className="mt-1.5 text-muted-foreground">
                Write your student code <span className="font-mono font-medium text-foreground">{user.studentCode}</span> on the slip. Paying cash at the class? The teacher marks it for you.
              </p>
            </div>
          </div>
        </section>
        <section>
          <h2 className="mb-3 font-semibold">History</h2>
          <StudentPaymentList payments={payments} />
        </section>
      </div>
    </>
  );
}
