import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { CashForm } from "@/components/admin/cash-form";
import { SlipQueue } from "@/components/admin/slip-queue";
import { StatusBadge } from "@/components/payments/status-badge";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { listBatches } from "@/lib/batches/queries";
import { listPendingSlips, listRecentPayments } from "@/lib/cards/queries";
import { addMonths, currentMonth, formatLkr, monthLabel, dayMonth } from "@/lib/months";
import { cn } from "@/lib/utils";
import { METHOD_LABELS } from "@/models/Payment";
import { getTr, getTm } from "@/lib/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Payments") });

export default async function AdminPaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  const tr = await getTr();
  const tm = await getTm();
  await requireRole("ADMIN", "/admin/payments");
  const { tab: rawTab } = await searchParams;
  const tab = rawTab === "cash" || rawTab === "history" ? rawTab : "slips";
  const [slips, batches, history] = await Promise.all([
    listPendingSlips(),
    tab === "cash" ? listBatches({ activeOnly: true }) : Promise.resolve([]),
    tab === "history" ? listRecentPayments(50) : Promise.resolve([]),
  ]);
  const now = currentMonth();
  const tabs = [
    { id: "slips", label: `${tr("Slips to approve")}${slips.length ? ` (${slips.length})` : ""}` },
    { id: "cash", label: tr("Mark cash") },
    { id: "history", label: tr("History") },
  ];

  return (
    <>
      <PageHeader title={tr("Payments")} description={tr("Approve bank slips, mark cash payments, and see what came in.")} />
      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/admin/payments?tab=${t.id}`}
            className={cn("shrink-0 rounded-full border px-3.5 py-1.5 text-sm", tab === t.id ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground")}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "slips" && <SlipQueue slips={slips} />}

      {tab === "cash" && (
        <div className="max-w-xl rounded-2xl border bg-card p-5">
          <CashForm
            batches={batches.map((b) => ({ id: b.id, title: b.title, monthlyFee: b.monthlyFee }))}
            months={[-2, -1, 0, 1, 2].map((d) => addMonths(now, d))}
            defaultMonth={now}
          />
        </div>
      )}

      {tab === "history" && (
        <form action="/api/admin/payments/export" method="get" className="mb-4 flex flex-wrap items-end gap-2 rounded-2xl border bg-card p-4">
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">{tr("Download payments received in")}</span>
            <select name="month" defaultValue={currentMonth()} className="h-10 rounded-lg border bg-background px-2 text-sm">
              {Array.from({ length: 12 }, (_, i) => addMonths(currentMonth(), -i)).map((m) => (
                <option key={m} value={m}>{monthLabel(m, "long", tr.lang)}</option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="outline" size="sm" className="h-10">
            <Download /> {tr("CSV for Excel")}
          </Button>
        </form>
      )}
      {tab === "history" &&
        (history.length === 0 ? (
          <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">{tr("No payments yet.")}</p>
        ) : (
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
            {history.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
                <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
                  <p className="font-medium">
                    <Link href={`/admin/students/${p.student?.id}`} className="hover:underline">{p.student?.name}</Link>{" "}
                    <span className="font-mono text-xs text-muted-foreground">{p.student?.studentCode}</span>
                  </p>
                  <p className="text-muted-foreground">{p.batchTitle} · {monthLabel(p.month, "short", tr.lang)} · {tr(METHOD_LABELS[p.method])}</p>
                  {p.rejectionReason && <p className="text-xs text-destructive">{tm(p.rejectionReason)}</p>}
                  {p.notes && <p className="text-xs text-highlight-foreground">{tm(p.notes)}</p>}
                  {p.refundNote && <p className="text-xs text-muted-foreground">{tr("Refunded: {note}", { note: tm(p.refundNote) })}</p>}
                </div>
                <span className="tabular-nums">{formatLkr(p.amount)}</span>
                <StatusBadge status={p.refundedAt ? "REFUNDED" : p.status} />
                <span className="w-14 text-right text-xs text-muted-foreground">{p.verifiedAt ? dayMonth(p.verifiedAt, tr.lang) : ""}</span>
              </li>
            ))}
          </ul>
        ))}
    </>
  );
}
