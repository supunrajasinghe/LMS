import { formatLkr, monthLabel } from "@/lib/months";
import type { MonthRevenue } from "@/lib/cards/queries";
import { METHOD_LABELS } from "@/models/Payment";
import { getTr } from "@/lib/i18n/server";

/**
 * Six months of revenue: one series, one hue (primary), thin bars rounded at
 * the data end, only the latest value labelled, hover for each month, and the
 * same numbers as a table under it.
 */
export async function RevenueChart({ data }: { data: MonthRevenue[] }) {
  const tr = await getTr();
  const max = Math.max(1, ...data.map((d) => d.total));
  const last = data.at(-1);
  return (
    <figure className="rounded-2xl border bg-card p-5">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{tr("Revenue by month")}</span>
        <span className="text-xs text-muted-foreground">{tr("completed payments")}</span>
      </figcaption>
      <div className="mt-5 flex h-40 items-end gap-3 border-b border-border/70 sm:gap-6" role="img" aria-label={tr("Revenue for the last six months; numbers in the table below")}>
        {data.map((d) => {
          const pct = (d.total / max) * 100;
          const isLast = d === last;
          return (
            <div key={d.month} className="group relative flex h-full flex-1 flex-col items-center justify-end">
              {isLast && d.total > 0 && (
                <span className="mb-1 text-xs font-medium tabular-nums text-foreground">{formatLkr(d.total)}</span>
              )}
              <div
                className="w-full max-w-10 rounded-t-[4px] bg-primary transition-opacity group-hover:opacity-80"
                style={{ height: d.total > 0 ? `max(${pct}%, 3px)` : 0 }}
              />
              {/* Hover target is the whole column, bigger than the bar. */}
              <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden w-max -translate-x-1/2 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md group-hover:block">
                <p className="font-medium">{monthLabel(d.month, "long", tr.lang)}</p>
                <p className="tabular-nums">{formatLkr(d.total)}</p>
                {(["PAYHERE", "BANK_SLIP", "CASH"] as const).map((m) => (
                  <p key={m} className="text-muted-foreground tabular-nums">{tr(METHOD_LABELS[m])}: {formatLkr(d.byMethod[m])}</p>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-3 sm:gap-6">
        {data.map((d) => (
          <span key={d.month} className="flex-1 text-center text-xs text-muted-foreground">{monthLabel(d.month, "short", tr.lang).split(" ")[tr.lang === "si" ? 1 : 0]}</span>
        ))}
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-muted-foreground">{tr("Show as table")}</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead className="text-xs text-muted-foreground">
            <tr><th className="py-1 font-normal">{tr("Month")}</th><th className="font-normal">{tr("Online")}</th><th className="font-normal">{tr("Slip")}</th><th className="font-normal">{tr("Cash")}</th><th className="text-right font-normal">{tr("Total")}</th></tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.month} className="border-t">
                <td className="py-1">{monthLabel(d.month, "short", tr.lang)}</td>
                <td>{formatLkr(d.byMethod.PAYHERE)}</td>
                <td>{formatLkr(d.byMethod.BANK_SLIP)}</td>
                <td>{formatLkr(d.byMethod.CASH)}</td>
                <td className="text-right font-medium">{formatLkr(d.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
