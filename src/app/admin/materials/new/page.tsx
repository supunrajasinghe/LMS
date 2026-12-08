import type { Metadata } from "next";
import Link from "next/link";
import { MaterialForm } from "@/components/admin/material-form";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import { listBatches } from "@/lib/batches/queries";
import { addMonths, currentMonth } from "@/lib/months";

export const metadata: Metadata = { title: "Add material" };

export default async function NewMaterialPage() {
  await requireRole("ADMIN", "/admin/materials/new");
  const batches = await listBatches({ activeOnly: true });
  const now = currentMonth();
  const months = [-2, -1, 0, 1, 2, 3].map((d) => addMonths(now, d));
  return (
    <>
      <PageHeader title="Add material" description="Paid items unlock for students with an active card for that batch and month.">
        <Link href="/admin/materials" className="text-sm text-muted-foreground hover:text-foreground">← All materials</Link>
      </PageHeader>
      <div className="max-w-2xl rounded-2xl border bg-card p-5 sm:p-6">
        {batches.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Create a batch first on the <Link href="/admin/batches" className="text-primary underline">Batches</Link> page.
          </p>
        ) : (
          <MaterialForm batches={batches.map((b) => ({ id: b.id, title: b.title }))} months={months} defaultMonth={now} />
        )}
      </div>
    </>
  );
}
