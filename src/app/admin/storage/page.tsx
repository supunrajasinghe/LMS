import { HardDrive, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { storage } from "@/lib/storage";
import { findUnused, MIN_AGE_HOURS } from "@/lib/storage/sweep";
import { deleteUnusedAction } from "@/lib/storage/sweep-actions";

export const metadata: Metadata = { title: "Storage" };

const dateFmt = new Intl.DateTimeFormat("en-LK", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Colombo" });

function size(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const KIND: Record<string, string> = {
  slips: "Bank slip",
  answers: "Answer photo",
  materials: "Material",
  exams: "Exam paper / picture",
  corrected: "Marked page",
  site: "Teacher photo",
};

export default async function StoragePage({ searchParams }: PageProps<"/admin/storage">) {
  await requireRole("ADMIN", "/admin/storage");
  const sp = await searchParams;
  const check = sp.check === "1";
  const report = check ? await findUnused() : null;
  const deleted = typeof sp.deleted === "string" ? Number(sp.deleted) : null;

  return (
    <>
      <PageHeader
        title="Storage"
        description={`Files uploaded but never saved — abandoned forms, refused slips, replaced photos. Only files older than ${MIN_AGE_HOURS} hours are listed.`}
      />
      <p className="mb-4 text-sm text-muted-foreground">
        Storage: <span className="font-medium text-foreground">{storage().name === "r2" ? "Cloudflare R2" : "this server's disk (.data/storage)"}</span>
      </p>

      {deleted !== null && (
        <p className="mb-4 rounded-xl border bg-success/10 px-4 py-3 text-sm">
          Deleted {deleted} unused file{deleted === 1 ? "" : "s"} ({size(Number(sp.bytes ?? 0))}).
          {sp.more === "1" && " There are more — run it again."}
        </p>
      )}

      {!report ? (
        <div className="rounded-2xl border bg-card p-6 text-center">
          <HardDrive className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">Looks through every upload and compares it with the records that use it. Nothing is deleted yet.</p>
          <Button asChild className="mt-4"><Link href="/admin/storage?check=1">Find unused files</Link></Button>
        </div>
      ) : report.unused.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">
          Checked {report.scanned} files — none are unused.
        </p>
      ) : (
        <div className="rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
            <p className="text-sm">
              <span className="font-semibold">{report.unused.length}</span> of {report.scanned} files are unused · {size(report.unusedBytes)}
            </p>
            <form action={deleteUnusedAction}>
              <Button type="submit" variant="destructive" size="sm"><Trash2 /> Delete unused files</Button>
            </form>
          </div>
          <ul className="max-h-[28rem] divide-y overflow-y-auto text-sm">
            {report.unused.slice(0, 200).map((f) => (
              <li key={`${f.bucket}:${f.key}`} className="flex items-center gap-3 px-4 py-2">
                <span className="w-40 shrink-0 text-muted-foreground">{KIND[f.key.split("/")[0]] ?? "File"}{f.bucket === "public" ? " (public)" : ""}</span>
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{f.key}</span>
                <span className="tabular-nums text-xs text-muted-foreground">{size(f.size)}</span>
                <span className="w-24 text-right text-xs text-muted-foreground">{dateFmt.format(f.lastModified)}</span>
              </li>
            ))}
          </ul>
          {report.unused.length > 200 && <p className="border-t px-4 py-2 text-xs text-muted-foreground">Showing the oldest 200.</p>}
        </div>
      )}
    </>
  );
}
