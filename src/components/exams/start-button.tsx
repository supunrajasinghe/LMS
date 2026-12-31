"use client";

import { Loader2, Play } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { startAttemptAction } from "@/lib/exams/student-actions";
import { useMessage, useT } from "@/lib/i18n/client";

export function StartExamButton({ examId, minutes }: { examId: string; minutes: number }) {
  const [pending, start] = useTransition();
  const t = useT();
  const tm = useMessage();
  return (
    <Button
      size="lg"
      className="h-12 w-full text-base"
      disabled={pending}
      onClick={() => {
        if (!confirm(t.exam.startConfirm(minutes))) return;
        start(async () => {
          const res = await startAttemptAction(examId);
          if (res?.error) toast.error(tm(res.error));
        });
      }}
    >
      {pending ? <Loader2 className="animate-spin" /> : <Play />} {t.exam.start}
    </Button>
  );
}
