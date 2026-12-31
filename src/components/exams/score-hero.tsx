import { CheckCircle2, CircleDashed, CircleSlash, Clock, XCircle, type LucideIcon } from "lucide-react";
import type { LineResult } from "@/lib/exams/sheet";
import { cn } from "@/lib/utils";

/** One sign and colour for each result, wherever results are shown. */
export const RESULT_LOOK: Record<LineResult, { icon: LucideIcon; chip: string }> = {
  RIGHT: { icon: CheckCircle2, chip: "bg-success/10 text-success" },
  PARTLY: { icon: CircleDashed, chip: "bg-highlight/20 text-highlight-foreground" },
  WRONG: { icon: XCircle, chip: "bg-destructive/10 text-destructive" },
  BLANK: { icon: CircleSlash, chip: "bg-muted text-muted-foreground" },
  WAITING: { icon: Clock, chip: "bg-muted text-muted-foreground" },
};

/** The marks of a paper, for every kind of paper; `percent` is null until marking is finished. */
export function ScoreHero({ label, score, total, percent, counts, names }: { label: string; score: number; total: number; percent: number | null; counts?: Record<LineResult, number>; names?: Record<LineResult, string> }) {
  return (
    <section className="mb-5 rounded-2xl bg-hero p-5 text-hero-foreground sm:p-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-hero-foreground/80">{label}</p>
          <p className="text-4xl font-bold tabular-nums sm:text-5xl">{score}<span className="text-2xl font-semibold text-hero-foreground/75">/{total}</span></p>
        </div>
        {percent !== null && <p className="text-4xl font-bold tabular-nums sm:text-5xl">{percent}%</p>}
      </div>
      {percent !== null && (
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/20" aria-hidden>
          <div className="h-full rounded-full bg-white" style={{ width: `${Math.min(100, percent)}%` }} />
        </div>
      )}
      {counts && names && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {(Object.keys(RESULT_LOOK) as LineResult[]).filter((r) => counts[r] > 0).map((r) => {
            const { icon: Icon } = RESULT_LOOK[r];
            return (
              <li key={r} className="flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1.5 text-sm">
                <Icon className="size-4 shrink-0" aria-hidden /> <span className="font-bold tabular-nums">{counts[r]}</span> {names[r]}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** On a question with full marks, or one still waiting: hidden while <ReviewFilter> shows only the ones to revise. */
export const HIDE_WHEN_REVISING = "group-data-[only=revise]/review:hidden";

/** The mark of one question, with its sign. */
export function MarkChip({ result, name, children }: { result: LineResult; name?: string; children: string }) {
  const { icon: Icon, chip } = RESULT_LOOK[result];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 self-start whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold tabular-nums", chip)}>
      <Icon className="size-3.5" {...(name ? { role: "img", "aria-label": name } : { "aria-hidden": true })} /> {children}
    </span>
  );
}
