import { CheckCircle2, Clock, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { requireRole } from "@/lib/auth/session";
import { studentClasses, type MonthTile } from "@/lib/classes/queries";
import { formatLkr, monthLabel, payableMonths } from "@/lib/months";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "My classes" };

function Tile({ batchId, tile, payable }: { batchId: string; tile: MonthTile; payable: boolean }) {
  const label = monthLabel(tile.month);
  const items = `${tile.items} item${tile.items === 1 ? "" : "s"}`;
  if (tile.status === "ACTIVE") {
    return (
      <Link href={`/dashboard/classes/${batchId}/${tile.month}`} className="group rounded-xl border border-success/30 bg-success/5 p-3.5 transition hover:border-success/60 hover:shadow-sm">
        <CheckCircle2 className="size-5 text-success" />
        <p className="mt-2 font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{items} · Open →</p>
      </Link>
    );
  }
  if (tile.status === "PENDING") {
    return (
      <div className="rounded-xl border border-highlight/40 bg-highlight/10 p-3.5">
        <Clock className="size-5 text-highlight-foreground" />
        <p className="mt-2 font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">Slip waiting for approval</p>
      </div>
    );
  }
  const body = (
    <>
      <Lock className="size-5 text-muted-foreground" />
      <p className="mt-2 font-medium">{label}</p>
      <p className="text-xs text-muted-foreground">{payable ? `${items} · Pay to unlock` : `${items} · Locked`}</p>
    </>
  );
  return payable ? (
    <Link href={`/dashboard/payments?batch=${batchId}&month=${tile.month}`} className="rounded-xl border bg-card p-3.5 transition hover:border-primary/40">{body}</Link>
  ) : (
    <div className="rounded-xl border bg-muted/40 p-3.5 opacity-80">{body}</div>
  );
}

export default async function ClassesPage() {
  const user = await requireRole("STUDENT", "/dashboard/classes");
  const batches = await studentClasses(user.id, user.examYear);
  const payable = new Set(payableMonths());
  const mine = batches.filter((b) => b.mine);
  const others = batches.filter((b) => !b.mine);

  const section = (list: typeof batches) =>
    list.map((b) => (
      <section key={b.id} className="rounded-2xl border bg-card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h2 className="font-semibold">{b.title}</h2>
          <Badge variant="secondary">A/L {b.examYear}</Badge>
          <span className="text-sm text-muted-foreground">{formatLkr(b.monthlyFee)} / month</span>
        </div>
        <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4")}>
          {b.months.map((t) => (
            <Tile key={t.month} batchId={b.id} tile={t} payable={payable.has(t.month)} />
          ))}
        </div>
      </section>
    ));

  return (
    <>
      <PageHeader title="My classes" description="Each month unlocks when your card for that month is active." />
      {batches.length === 0 && (
        <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">No classes are open yet.</p>
      )}
      <div className="space-y-4">{section(mine)}</div>
      {others.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-sm font-medium text-muted-foreground">Other batches</h2>
          <div className="space-y-4">{section(others)}</div>
        </>
      )}
    </>
  );
}
