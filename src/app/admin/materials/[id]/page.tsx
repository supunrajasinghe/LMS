import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MaterialForm } from "@/components/admin/material-form";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import { listBatches } from "@/lib/batches/queries";
import { getEditableMaterial } from "@/lib/materials/admin";
import { addMonths, currentMonth } from "@/lib/months";
import { getTr } from "@/lib/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Edit material") });

export default async function EditMaterialPage({ params }: PageProps<"/admin/materials/[id]">) {
  const tr = await getTr();
  await requireRole("ADMIN", "/admin/materials");
  const material = await getEditableMaterial((await params).id);
  if (!material) notFound();
  // Closed batches only when the material is already in them.
  const batches = (await listBatches()).filter((b) => b.isActive || material.batchIds.includes(b.id));
  const now = currentMonth();
  return (
    <>
      <PageHeader title={tr("Edit material")} description={material.title}>
        <Link href="/admin/materials" className="text-sm text-muted-foreground hover:text-foreground">← {tr("All materials")}</Link>
      </PageHeader>
      <div className="max-w-2xl rounded-2xl border bg-card p-5 sm:p-6">
        <MaterialForm material={material} batches={batches.map((b) => ({ id: b.id, title: b.title }))} months={[-2, -1, 0, 1, 2, 3].map((d) => addMonths(now, d))} defaultMonth={now} />
      </div>
    </>
  );
}
