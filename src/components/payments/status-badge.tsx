import { cn } from "@/lib/utils";

const STYLES: Record<string, { label: string; className: string }> = {
  ACTIVE: { label: "Active", className: "bg-success/15 text-success" },
  COMPLETED: { label: "Paid", className: "bg-success/15 text-success" },
  PENDING: { label: "Waiting for approval", className: "bg-highlight/25 text-highlight-foreground" },
  REJECTED: { label: "Rejected", className: "bg-destructive/10 text-destructive" },
  EXPIRED: { label: "Expired", className: "bg-muted text-muted-foreground" },
  REFUNDED: { label: "Refunded", className: "bg-muted text-muted-foreground" },
  REVOKED: { label: "Revoked", className: "bg-destructive/10 text-destructive" },
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const s = STYLES[status] ?? { label: status, className: "bg-muted" };
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", s.className, className)}>
      {s.label}
    </span>
  );
}
