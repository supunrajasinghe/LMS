import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const TONE = { muted: "bg-muted text-muted-foreground", success: "bg-success/15 text-success" };

/** Nothing to do on this paper now: locked, closed or sent. */
export function ExamNotice({ icon: Icon, tone = "muted", title, children }: { icon: LucideIcon; tone?: keyof typeof TONE; title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border bg-card px-6 py-10 text-center">
      <span className={cn("mx-auto grid size-16 place-items-center rounded-2xl", TONE[tone])}><Icon className="size-8" /></span>
      <p className="mt-4 text-lg font-semibold">{title}</p>
      <div className="mt-1 text-sm text-muted-foreground">{children}</div>
    </div>
  );
}
