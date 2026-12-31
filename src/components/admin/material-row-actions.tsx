"use client";

import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { deleteMaterialAction, setMaterialPublishedAction } from "@/lib/materials/actions";

export function MaterialRowActions({ id, title, isPublished, openHref }: { id: string; title: string; isPublished: boolean; openHref: string | null }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-1">
      <Switch
        checked={isPublished}
        disabled={pending}
        aria-label={isPublished ? "Hide from students" : "Show to students"}
        onCheckedChange={(v) => start(() => setMaterialPublishedAction(id, v))}
      />
      {openHref && (
        <Button variant="ghost" size="icon-sm" asChild aria-label="Open">
          <a href={openHref} target="_blank" rel="noreferrer"><ExternalLink /></a>
        </Button>
      )}
      <Button variant="ghost" size="icon-sm" asChild aria-label={`Edit ${title}`}>
        <Link href={`/admin/materials/${id}`}><Pencil /></Link>
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={pending}
        aria-label={`Delete ${title}`}
        onClick={() => {
          if (!confirm(`Delete "${title}"? The file is removed too.`)) return;
          start(async () => {
            const res = await deleteMaterialAction(id);
            if (res.error) toast.error(res.error);
            else toast.success("Deleted.");
          });
        }}
      >
        <Trash2 />
      </Button>
    </div>
  );
}
