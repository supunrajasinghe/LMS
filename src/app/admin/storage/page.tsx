import { HardDrive, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { storage } from "@/lib/storage";
import { findUnused, MIN_AGE_HOURS } from "@/lib/storage/sweep";
import { deleteUnusedAction } from "@/lib/storage/sweep-actions";
import { type AdminText, dateLabel } from "@/lib/i18n/admin";
import { getTr } from "@/lib/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Storage") });

function size(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const KIND: Record<string, AdminText> = {
  slips: "Bank slip",
  answers: "Answer photo",
  materials: "Material",
  exams: "Exam paper / picture",
  corrected: "Marked page",
  site: "Teacher photo",
};

export default async function StoragePage({ searchParams }: PageProps<"/admin/storage">) {
  const tr = await getTr();
  await requireRole("ADMIN", "/admin/storage");
  const sp = await searchParams;
  const check = sp.check === "1";
  const report = check ? await findUnused() : null;
  const deleted = typeof sp.deleted === "string" ? Number(sp.deleted) : null;

  return (
    <>
      <PageHeader
        title={tr("Storage")}
        description={tr("Files uploaded but never saved — abandoned forms, refused slips, replaced photos. Only files older than {n} hours are listed.", { n: MIN_AGE_HOURS })}
      />
      <p className="mb-4 text-sm text-muted-foreground">
        {tr("Storage")}: <span className="font-medium text-foreground">{storage().name === "r2" ? tr("Cloudflare R2") : tr("this server's disk (.data/storage)")}</span>
      </p>

      {deleted !== null && (
        <p className="mb-4 rounded-xl border bg-success/10 px-4 py-3 text-sm">
          {tr(deleted === 1 ? "Deleted {n} unused file ({size})." : "Deleted {n} unused files ({size}).", { n: deleted, size: size(Number(sp.bytes ?? 0)) })}
          {sp.more === "1" && ` ${tr("There are more — run it again.")}`}
        </p>
      )}

      {!report ? (
        <div className="rounded-2xl border bg-card p-6 text-center">
          <HardDrive className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">{tr("Looks through every upload and compares it with the records that use it. Nothing is deleted yet.")}</p>
          <Button asChild className="mt-4"><Link href="/admin/storage?check=1">{tr("Find unused files")}</Link></Button>
        </div>
      ) : report.unused.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">
          {tr("Checked {n} files — none are unused.", { n: report.scanned })}
        </p>
      ) : (
        <div className="rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
            <p className="text-sm">
              {tr("{n} of {total} files are unused", { n: report.unused.length, total: report.scanned })} · {size(report.unusedBytes)}
            </p>
            <form action={deleteUnusedAction}>
              <Button type="submit" variant="destructive" size="sm"><Trash2 /> {tr("Delete unused files")}</Button>
            </form>
          </div>
          <ul className="max-h-[28rem] divide-y overflow-y-auto text-sm">
            {report.unused.slice(0, 200).map((f) => (
              <li key={`${f.bucket}:${f.key}`} className="flex items-center gap-3 px-4 py-2">
                <span className="w-40 shrink-0 text-muted-foreground">{tr(KIND[f.key.split("/")[0]] ?? "File")}{f.bucket === "public" ? ` (${tr("public")})` : ""}</span>
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{f.key}</span>
                <span className="tabular-nums text-xs text-muted-foreground">{size(f.size)}</span>
                <span className="w-24 text-right text-xs text-muted-foreground">{dateLabel(f.lastModified, tr.lang)}</span>
              </li>
            ))}
          </ul>
          {report.unused.length > 200 && <p className="border-t px-4 py-2 text-xs text-muted-foreground">{tr("Showing the oldest 200.")}</p>}
        </div>
      )}
    </>
  );
}
