"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { deleteExamAction, setExamPublishedAction } from "@/lib/exams/admin-actions";
import { RowMenu } from "./row-menu";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

export function ExamRowActions({ id, title, isPublished }: { id: string; title: string; isPublished: boolean }) {
  const tr = useTr();
  const tm = useMessage();
  const [pending, start] = useTransition();
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Switch checked={isPublished} disabled={pending} aria-label={isPublished ? tr("Unpublish") : tr("Publish")} onCheckedChange={(v) => start(() => setExamPublishedAction(id, v))} />
      <RowMenu
        title={title}
        editHref={`/admin/exams/${id}`}
        disabled={pending}
        onDelete={() => {
          if (!confirm(tr('Delete "{title}"?', { title }))) return;
          start(async () => {
            const res = await deleteExamAction(id);
            if (res.error) toast.error(tm(res.error));
            else toast.success(tr("Deleted."));
          });
        }}
      />
    </div>
  );
}
