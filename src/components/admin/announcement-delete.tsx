"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteAnnouncementAction } from "@/lib/announcements/actions";

export function DeleteAnnouncementButton({ id, title }: { id: string; title: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={`Delete “${title}”`}
      disabled={pending}
      onClick={() => {
        if (!window.confirm(`Delete “${title}”? Students stop seeing it. SMS already sent can't be taken back.`)) return;
        start(async () => {
          const res = await deleteAnnouncementAction(id);
          if (res.error) toast.error(res.error);
        });
      }}
    >
      {pending ? <Loader2 className="animate-spin" /> : <Trash2 />}
    </Button>
  );
}
