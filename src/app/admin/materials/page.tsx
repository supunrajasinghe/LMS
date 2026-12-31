import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { MaterialRowActions } from "@/components/admin/material-row-actions";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { AUDIENCES, audienceLabel, type Audience } from "@/lib/audience";
import { listAdminMaterials } from "@/lib/materials/admin";
import { cn } from "@/lib/utils";
import { MATERIAL_TYPE_LABELS } from "@/models/Material";

export const metadata: Metadata = { title: "Materials" };

const TABS: { label: string; value?: Audience }[] = [
  { label: "All" },
  { label: "Batches", value: "PAID" },
  { label: "Chosen students", value: "STUDENTS" },
  { label: "Free", value: "PUBLIC" },
];

export default async function AdminMaterialsPage({ searchParams }: PageProps<"/admin/materials">) {
  await requireRole("ADMIN", "/admin/materials");
  const sp = await searchParams;
  const visibility = AUDIENCES.find((a) => a === sp.visibility);
  const rows = await listAdminMaterials({ visibility });
  return (
    <>
      <PageHeader title="Materials" description="Tutes, papers and lessons — for batches, chosen students, or everyone.">
        <Button asChild>
          <Link href="/admin/materials/new"><Plus /> Add material</Link>
        </Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.label}
            href={t.value ? `/admin/materials?visibility=${t.value}` : "/admin/materials"}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm",
              visibility === t.value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">Nothing here yet.</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {rows.map((m) => (
            <li key={m.id} className={cn("flex items-center gap-3 px-4 py-3", !m.isPublished && "opacity-60")}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{m.title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge variant="secondary">{MATERIAL_TYPE_LABELS[m.type]}</Badge>
                  {m.visibility === "PUBLIC" ? (
                    <Badge className="bg-highlight/25 text-highlight-foreground hover:bg-highlight/25">Free</Badge>
                  ) : (
                    <span>{audienceLabel(m)}</span>
                  )}
                  {m.year && <span>· {m.year}</span>}
                  {!m.isPublished && <span>· hidden</span>}
                </div>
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
