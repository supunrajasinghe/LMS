"use client";

import { AlertCircle } from "lucide-react";
import { useMessage } from "@/lib/i18n/client";

/** Server messages are English; a known one shows in the student's language (D-35). */
export function FormAlert({ message }: { message?: string }) {
  const tm = useMessage();
  if (!message) return null;
  return (
    <div role="alert" className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <p>{tm(message)}</p>
    </div>
  );
}
