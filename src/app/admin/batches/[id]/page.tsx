import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BatchForm } from "@/components/admin/batch-form";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import { getBatch } from "@/lib/batches/queries";
import { getTr } from "@/lib/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Edit batch") });

export default async function EditBatchPage({ params }: PageProps<"/admin/batches/[id]">) {
  const tr = await getTr();
  await requireRole("ADMIN", "/admin/batches");
  const batch = await getBatch((await params).id);
  if (!batch) notFound();
  return (
    <>
      <PageHeader title={tr("Edit batch")} description={batch.title} />
      <div className="max-w-xl rounded-2xl border bg-card p-5">
        <BatchForm batch={batch} />
      </div>
    </>
  );
}
