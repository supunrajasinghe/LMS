import { BookOpen, ClipboardList, Download, FileText, PlayCircle, ScrollText } from "lucide-react";
import type { SiteDict } from "@/lib/i18n/site-en";
import { getSiteT } from "@/lib/i18n/server";
import type { PublicMaterial } from "@/lib/materials/public";
import type { MaterialType } from "@/models/Material";
import { cn } from "@/lib/utils";

const ICONS: Record<MaterialType, typeof FileText> = {
  TUTE: BookOpen,
  PAST_PAPER: FileText,
  MODEL_PAPER: ClipboardList,
  SYLLABUS: ScrollText,
  VIDEO: PlayCircle,
};

function formatSize(bytes: number | null): string | null {
  if (!bytes) return null;
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function MaterialCard({ material, t }: { material: PublicMaterial; t: SiteDict["materials"] }) {
  const Icon = ICONS[material.type];
  const href = material.type === "VIDEO" ? material.videoUrl : material.fileUrl;
  const size = formatSize(material.fileSize);
  const video = material.type === "VIDEO";
  const Action = video ? PlayCircle : Download;
  const body = (
    <>
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-6" /></span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-3 font-semibold leading-snug">{material.title}</span>
        {material.description && <span className="mt-1 line-clamp-2 text-sm text-muted-foreground">{material.description}</span>}
        <span className="mt-1.5 block text-sm text-muted-foreground">{[t.types[material.type], material.year, size ?? (video ? t.freeSeminar : t.free)].filter(Boolean).join(" · ")}</span>
      </span>
      {href ? (
        <span className="grid size-10 shrink-0 place-items-center self-center rounded-full bg-secondary text-secondary-foreground transition group-hover:bg-primary group-hover:text-primary-foreground">
          <Action className="size-5" aria-hidden /> <span className="sr-only">{video ? t.watch : t.download}</span>
        </span>
      ) : (
        <span className="shrink-0 self-center text-sm text-muted-foreground">{t.soon}</span>
      )}
    </>
  );
  const box = "flex h-full items-start gap-3.5 rounded-2xl border bg-card p-4";
  // The whole card is the button: easy to hit with a thumb.
  return href ? <a href={href} target="_blank" rel="noreferrer" className={cn(box, "group transition hover:border-primary/50")}>{body}</a> : <div className={box}>{body}</div>;
}

export async function MaterialGrid({ materials, searching = false }: { materials: PublicMaterial[]; searching?: boolean }) {
  const t = (await getSiteT()).materials;
  if (materials.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card/60 px-6 py-14 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary"><FileText className="size-7" /></span>
        <p className="mt-3 font-semibold">{searching ? t.noMatch : t.emptyTitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">{searching ? t.noMatchBody : t.emptyBody}</p>
      </div>
    );
  }
  return (
    <ul className="grid gap-3 md:grid-cols-2 lg:gap-4">
      {materials.map((m) => (
        <li key={m.id}><MaterialCard material={m} t={t} /></li>
      ))}
    </ul>
  );
}
