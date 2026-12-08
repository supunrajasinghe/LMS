/**
 * SMS notice wording (plan 0001 D-30). Pure. English GSM-7 so most notices
 * fit one segment; long batch or exam titles are shortened.
 */
import { formatLkr, monthLabel } from "@/lib/months";

// Plain ASCII only: one "…" or "–" switches the whole SMS to Unicode (70 chars a segment).
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 3).trimEnd()}...` : s);

/** "January 2027", or "Jan 2027 to Mar 2027" for several consecutive months. */
export function monthsText(months: string[]): string {
  const sorted = [...months].sort();
  if (sorted.length <= 1) return monthLabel(sorted[0] ?? "");
  return `${monthLabel(sorted[0], "short")} to ${monthLabel(sorted[sorted.length - 1], "short")}`;
}

export const noticeText = {
  slipApproved: (site: string, batch: string, months: string[]) =>
    `${site}: your payment for ${clip(batch, 40)}, ${monthsText(months)} is approved. Your classes are unlocked.`,
  slipRejected: (site: string, batch: string, months: string[], reason: string) =>
    `${site}: your bank slip for ${clip(batch, 40)}, ${monthsText(months)} was not accepted: ${clip(reason, 80)}. Please send a new slip in the app.`,
  cashRecorded: (site: string, batch: string, months: string[], amount: number) =>
    `${site}: cash payment of ${formatLkr(amount)} received for ${clip(batch, 40)}, ${monthsText(months)}. Your classes are unlocked.`,
  essayMarked: (site: string, exam: string, score: number, total: number) =>
    `${site}: your answers for ${clip(exam, 50)} are marked: ${score}/${total}. See the teacher's feedback in the app.`,
};
