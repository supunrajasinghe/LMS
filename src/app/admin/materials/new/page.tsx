import type { Metadata } from "next";
import Link from "next/link";
import { MaterialForm } from "@/components/admin/material-form";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import { listBatches } from "@/lib/batches/queries";
import { addMonths, currentMonth } from "@/lib/months";
import { getTr } from "@/lib/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Add material") });

export default async function NewMaterialPage() {
  const tr = await getTr();
  await requireRole("ADMIN", "/admin/materials/new");
  const batches = await listBatches({ activeOnly: true });
  const now = currentMonth();
  const months = [-2, -1, 0, 1, 2, 3].map((d) => addMonths(now, d));
  return (
    <>
      <PageHeader title={tr("Add material")} description={tr("A tute, paper or lesson for batches, chosen students, or everyone.")}>
        <Link href="/admin/materials" className="text-sm text-muted-foreground hover:text-foreground">← {tr("All materials")}</Link>
      </PageHeader>
      <div className="max-w-2xl rounded-2xl border bg-card p-5 sm:p-6">
        <MaterialForm batches={batches.map((b) => ({ id: b.id, title: b.title }))} months={months} defaultMonth={now} />
      </div>
    </>
  );
}
