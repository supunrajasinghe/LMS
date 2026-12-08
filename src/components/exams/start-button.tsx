"use client";

import { Loader2, Play } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { startMcqAction } from "@/lib/exams/student-actions";

export function StartExamButton({ examId, minutes }: { examId: string; minutes: number }) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="lg"
      className="h-11 px-6"
      disabled={pending}
      onClick={() => {
        if (!confirm(`The ${minutes}-minute timer starts now and keeps running even if you close the page. Start?`)) return;
        start(async () => {
          const res = await startMcqAction(examId);
          if (res?.error) toast.error(res.error);
        });
      }}
    >
      {pending ? <Loader2 className="animate-spin" /> : <Play />} Start exam
    </Button>
  );
}
