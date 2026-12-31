import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BatchForm } from "@/components/admin/batch-form";
import { BatchToggle } from "@/components/admin/batch-toggle";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { listBatches } from "@/lib/batches/queries";
import { formatLkr } from "@/lib/months";
import { getTr } from "@/lib/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Batches") });

export default async function BatchesPage() {
  const tr = await getTr();
  await requireRole("ADMIN", "/admin/batches");
  const batches = await listBatches();
  return (
    <>
      <PageHeader title={tr("Batches")} description={tr("Each batch has its own monthly fee and monthly content.")} />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
        <section className="space-y-3">
          {batches.length === 0 && (
            <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">{tr("No batches yet. Create the first one.")}</p>
          )}
          {batches.map((b) => (
            <div key={b.id} className="flex items-center gap-4 rounded-2xl border bg-card p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{b.title}</p>
                  <Badge variant="secondary">{tr("A/L {year}", { year: b.examYear })}</Badge>
                  {!b.isActive && <Badge variant="outline">{tr("Inactive")}</Badge>}
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {tr("{fee} / month", { fee: formatLkr(b.monthlyFee) })}{b.description ? ` · ${b.description}` : ""}
                </p>
              </div>
              <BatchToggle id={b.id} isActive={b.isActive} />
              <Button variant="ghost" size="icon" asChild aria-label={tr("Edit {title}", { title: b.title })}>
                <Link href={`/admin/batches/${b.id}`}><Pencil /></Link>
              </Button>
            </div>
          ))}
        </section>
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="mb-4 font-semibold">{tr("New batch")}</h2>
          <BatchForm />
        </section>
      </div>
    </>
  );
}
