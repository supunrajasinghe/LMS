"use client";

import { useState, type ReactNode } from "react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** "All answers" or only the ones to revise, over the answers the server already drew. */
export function ReviewFilter({ toRevise, children }: { toRevise: number; children: ReactNode }) {
  const [only, setOnly] = useState<"all" | "revise">("all");
  const x = useT().exam;
  return (
    <section data-only={only} className="group/review">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{x.review}</h2>
        {toRevise > 0 && (
          <div role="radiogroup" aria-label={x.review} className="grid w-full grid-cols-2 rounded-xl bg-muted p-1 sm:w-auto sm:min-w-80">
            {([["all", x.allAnswers], ["revise", x.toRevise(toRevise)]] as const).map(([value, label]) => (
              <button key={value} type="button" role="radio" aria-checked={only === value} onClick={() => setOnly(value)} className={cn("min-h-10 rounded-lg px-3 text-sm font-semibold", only === value ? "bg-card shadow-xs" : "text-muted-foreground")}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      {children}
    </section>
  );
}
