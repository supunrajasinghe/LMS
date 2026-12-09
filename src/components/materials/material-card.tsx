import { BookOpen, ClipboardList, Download, FileText, PlayCircle, ScrollText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PublicMaterial } from "@/lib/materials/public";
import { MATERIAL_TYPE_LABELS, type MaterialType } from "@/models/Material";
import { cn } from "@/lib/utils";

const ICONS: Record<MaterialType, typeof FileText> = {
  TUTE: BookOpen,
  PAST_PAPER: FileText,
  MODEL_PAPER: ClipboardList,
  SYLLABUS: ScrollText,
  VIDEO: PlayCircle,
};

const TONES: Record<MaterialType, string> = {
  TUTE: "bg-sky-50 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300",
  PAST_PAPER: "bg-indigo-50 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300",
  MODEL_PAPER: "bg-violet-50 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300",
  SYLLABUS: "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300",
  VIDEO: "bg-rose-50 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300",
};

function formatSize(bytes: number | null): string | null {
  if (!bytes) return null;
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function MaterialCard({ material }: { material: PublicMaterial }) {
  const Icon = ICONS[material.type];
  const href = material.type === "VIDEO" ? material.videoUrl : material.fileUrl;
  const size = formatSize(material.fileSize);
  return (
    <article className="group flex flex-col rounded-2xl border bg-card p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start gap-3">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", TONES[material.type])}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              {MATERIAL_TYPE_LABELS[material.type]}
            </span>
            {material.year && (
              <Badge variant="secondary" className="h-5 px-1.5 text-[11px]">{material.year}</Badge>
            )}
          </div>
          <h3 className="line-clamp-2 font-medium leading-snug">{material.title}</h3>
        </div>
      </div>
      {material.description && (
        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{material.description}</p>
      )}
      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <span className="text-xs text-muted-foreground">{size ?? (material.type === "VIDEO" ? "Free seminar" : "Free")}</span>
        {href ? (
          <Button size="sm" variant="secondary" asChild>
            <a href={href} target="_blank" rel="noreferrer">
              {material.type === "VIDEO" ? <PlayCircle /> : <Download />}
              {material.type === "VIDEO" ? "Watch" : "Download"}
            </a>
          </Button>
        ) : (
          <Button size="sm" variant="secondary" disabled>
            <Download /> Soon
          </Button>
        )}
      </div>
    </article>
  );
}

export function MaterialGrid({ materials }: { materials: PublicMaterial[] }) {
  if (materials.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card/60 px-6 py-14 text-center">
        <FileText className="mx-auto size-8 text-muted-foreground" />
        <p className="mt-3 font-medium">No materials here yet</p>
        <p className="mt-1 text-sm text-muted-foreground">New papers and notes are added every week.</p>
      </div>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {materials.map((m) => (
        <MaterialCard key={m.id} material={m} />
      ))}
    </div>
  );
}
