"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { deleteMaterialAction, setMaterialPublishedAction } from "@/lib/materials/actions";
import { RowMenu } from "./row-menu";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

export function MaterialRowActions({ id, title, isPublished, openHref }: { id: string; title: string; isPublished: boolean; openHref: string | null }) {
  const tr = useTr();
  const tm = useMessage();
  const [pending, start] = useTransition();
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Switch
        checked={isPublished}
        disabled={pending}
        aria-label={isPublished ? tr("Hide from students") : tr("Show to students")}
        onCheckedChange={(v) => start(() => setMaterialPublishedAction(id, v))}
      />
      <RowMenu
        title={title}
        editHref={`/admin/materials/${id}`}
        openHref={openHref}
        disabled={pending}
        onDelete={() => {
          if (!confirm(tr('Delete "{title}"? The file is removed too.', { title }))) return;
          start(async () => {
            const res = await deleteMaterialAction(id);
            if (res.error) toast.error(tm(res.error));
            else toast.success(tr("Deleted."));
          });
        }}
      />
    </div>
  );
}
