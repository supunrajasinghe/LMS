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

export const metadata: Metadata = { title: "Batches" };

export default async function BatchesPage() {
  await requireRole("ADMIN", "/admin/batches");
  const batches = await listBatches();
  return (
    <>
      <PageHeader title="Batches" description="Each batch has its own monthly fee and monthly content." />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
        <section className="space-y-3">
          {batches.length === 0 && (
            <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">No batches yet. Create the first one.</p>
          )}
          {batches.map((b) => (
            <div key={b.id} className="flex items-center gap-4 rounded-2xl border bg-card p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{b.title}</p>
                  <Badge variant="secondary">A/L {b.examYear}</Badge>
                  {!b.isActive && <Badge variant="outline">Inactive</Badge>}
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {formatLkr(b.monthlyFee)} / month{b.description ? ` · ${b.description}` : ""}
                </p>
              </div>
              <BatchToggle id={b.id} isActive={b.isActive} />
              <Button variant="ghost" size="icon" asChild aria-label={`Edit ${b.title}`}>
                <Link href={`/admin/batches/${b.id}`}><Pencil /></Link>
              </Button>
            </div>
          ))}
        </section>
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="mb-4 font-semibold">New batch</h2>
          <BatchForm />
        </section>
      </div>
    </>
  );
}
