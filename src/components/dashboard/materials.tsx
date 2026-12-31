import { Download, FileText, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MonthMaterial } from "@/lib/classes/queries";
import { getT } from "@/lib/i18n/server";
import { youtubeEmbedUrl } from "@/lib/video";

function size(bytes: number | null) {
  if (!bytes) return "";
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function Lessons({ lessons }: { lessons: MonthMaterial[] }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {lessons.map((v) => {
        const embed = youtubeEmbedUrl(v.videoUrl);
        return (
          <article key={v.id} className="overflow-hidden rounded-2xl border bg-card">
            {embed ? (
              <iframe src={embed} title={v.title} className="aspect-video w-full" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
            ) : (
              <div className="grid aspect-video place-items-center bg-muted"><PlayCircle className="size-10 text-muted-foreground" /></div>
            )}
            <div className="p-4">
              <p className="font-medium">{v.title}</p>
              {v.description && <p className="mt-1 text-sm text-muted-foreground">{v.description}</p>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export async function Files({ files }: { files: MonthMaterial[] }) {
  const t = await getT();
  return (
    <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
      {files.map((f) => (
        <li key={f.id} className="flex items-center gap-3 px-4 py-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><FileText className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{f.title}</p>
            <p className="text-xs text-muted-foreground">{t.month.types[f.type] ?? f.type}{f.fileSize ? ` · ${size(f.fileSize)}` : ""}</p>
          </div>
          {f.hasFile && (
            <Button size="sm" variant="secondary" asChild>
              {/* The link mints a 5-minute URL on each click (no shareable link). */}
              <a href={`/api/files/material/${f.id}`} target="_blank" rel="noreferrer"><Download /> {t.month.open}</a>
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
