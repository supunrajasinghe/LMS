"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { deleteExamAction, setExamPublishedAction } from "@/lib/exams/admin-actions";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

export function ExamRowActions({ id, title, isPublished }: { id: string; title: string; isPublished: boolean }) {
  const tr = useTr();
  const tm = useMessage();
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-1">
      <Switch checked={isPublished} disabled={pending} aria-label={isPublished ? tr("Unpublish") : tr("Publish")} onCheckedChange={(v) => start(() => setExamPublishedAction(id, v))} />
      <Button variant="ghost" size="icon-sm" asChild aria-label={tr("Edit {title}", { title })}>
        <Link href={`/admin/exams/${id}`}><Pencil /></Link>
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={pending}
        aria-label={tr("Delete {title}", { title })}
        onClick={() => {
          if (!confirm(tr('Delete "{title}"?', { title }))) return;
          start(async () => {
            const res = await deleteExamAction(id);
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
