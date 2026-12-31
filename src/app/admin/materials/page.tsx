import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { MaterialRowActions } from "@/components/admin/material-row-actions";
import { LinkTabs } from "@/components/shell/link-tabs";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { AUDIENCES, audienceLabel, type Audience } from "@/lib/audience";
import { listAdminMaterials } from "@/lib/materials/admin";
import { cn } from "@/lib/utils";
import { MATERIAL_TYPE_LABELS } from "@/models/Material";
import type { AdminText } from "@/lib/i18n/admin";
import { getTr } from "@/lib/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Materials") });

const TABS: { label: AdminText; value?: Audience }[] = [
  { label: "All" },
  { label: "Batches", value: "PAID" },
  { label: "Chosen students", value: "STUDENTS" },
  { label: "Free", value: "PUBLIC" },
];

export default async function AdminMaterialsPage({ searchParams }: PageProps<"/admin/materials">) {
  const tr = await getTr();
  await requireRole("ADMIN", "/admin/materials");
  const sp = await searchParams;
  const visibility = AUDIENCES.find((a) => a === sp.visibility);
  const rows = await listAdminMaterials({ visibility });
  return (
    <>
      <PageHeader title={tr("Materials")} description={tr("Tutes, papers and lessons — for batches, chosen students, or everyone.")}>
        <Button asChild>
          <Link href="/admin/materials/new"><Plus /> {tr("Add material")}</Link>
        </Button>
      </PageHeader>
      <LinkTabs label={tr("Materials")} tabs={TABS.map((t) => ({ href: t.value ? `/admin/materials?visibility=${t.value}` : "/admin/materials", label: tr(t.label), active: visibility === t.value }))} />
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">{tr("Nothing here yet.")}</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {rows.map((m) => (
            <li key={m.id} className="flex items-center gap-2 py-3 pl-4 pr-2">
              <div className={cn("min-w-0 flex-1", !m.isPublished && "opacity-60")}>
                <Link href={`/admin/materials/${m.id}`} aria-label={tr("Edit {title}", { title: m.title })} className="font-medium leading-snug hover:underline">{m.title}</Link>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {[tr(MATERIAL_TYPE_LABELS[m.type]), m.visibility === "PUBLIC" ? tr("Free") : audienceLabel(m, tr), m.year, !m.isPublished && tr("hidden")].filter(Boolean).join(" · ")}
                </p>
              </div>
              <MaterialRowActions
                id={m.id}
                title={m.title}
                isPublished={m.isPublished}
                openHref={m.type === "VIDEO" ? m.videoUrl : m.hasFile ? `/api/files/material/${m.id}` : null}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
