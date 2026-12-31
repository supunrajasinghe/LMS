"use client";

import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { deleteMaterialAction, setMaterialPublishedAction } from "@/lib/materials/actions";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

export function MaterialRowActions({ id, title, isPublished, openHref }: { id: string; title: string; isPublished: boolean; openHref: string | null }) {
  const tr = useTr();
  const tm = useMessage();
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-1">
      <Switch
        checked={isPublished}
        disabled={pending}
        aria-label={isPublished ? tr("Hide from students") : tr("Show to students")}
        onCheckedChange={(v) => start(() => setMaterialPublishedAction(id, v))}
      />
      {openHref && (
        <Button variant="ghost" size="icon-sm" asChild aria-label={tr("Open")}>
          <a href={openHref} target="_blank" rel="noreferrer"><ExternalLink /></a>
        </Button>
      )}
      <Button variant="ghost" size="icon-sm" asChild aria-label={tr("Edit {title}", { title })}>
        <Link href={`/admin/materials/${id}`}><Pencil /></Link>
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={pending}
        aria-label={tr("Delete {title}", { title })}
        onClick={() => {
          if (!confirm(tr('Delete "{title}"? The file is removed too.', { title }))) return;
          start(async () => {
            const res = await deleteMaterialAction(id);
            if (res.error) toast.error(tm(res.error));
            else toast.success(tr("Deleted."));
          });
        }}
      >
        <Trash2 />
      </Button>
    </div>
  );
}
