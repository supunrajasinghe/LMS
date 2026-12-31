"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteAnnouncementAction } from "@/lib/announcements/actions";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

export function DeleteAnnouncementButton({ id, title }: { id: string; title: string }) {
  const tr = useTr();
  const tm = useMessage();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={tr("Delete “{title}”", { title })}
      disabled={pending}
      onClick={() => {
        if (!window.confirm(tr("Delete “{title}”? Students stop seeing it. SMS already sent can't be taken back.", { title }))) return;
        start(async () => {
          const res = await deleteAnnouncementAction(id);
          if (res.error) toast.error(tm(res.error));
        });
      }}
    >
      {pending ? <Loader2 className="animate-spin" /> : <Trash2 />}
    </Button>
  );
}
