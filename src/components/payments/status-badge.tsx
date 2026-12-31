"use client";

import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
  ACTIVE: "bg-success/15 text-success",
  COMPLETED: "bg-success/15 text-success",
  PENDING: "bg-highlight/25 text-highlight-foreground",
  REJECTED: "bg-destructive/10 text-destructive",
  LOCKED: "bg-muted text-muted-foreground",
  EXPIRED: "bg-muted text-muted-foreground",
  REFUNDED: "bg-muted text-muted-foreground",
  REVOKED: "bg-destructive/10 text-destructive",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const t = useT();
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", STYLES[status] ?? "bg-muted", className)}>
      {status === "LOCKED" ? t.classes.locked : (t.status[status] ?? status)}
    </span>
  );
}
