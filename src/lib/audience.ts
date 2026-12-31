/** Who can open a paper, tute or lesson (plan 0001 D-48, D-49). Pure: safe for client components. */
import { monthLabel } from "./months";

/** Everyone, the card holders of its batches for one month, or chosen students. */
export const AUDIENCES = ["PUBLIC", "PAID", "STUDENTS"] as const;
export type Audience = (typeof AUDIENCES)[number];
export const MAX_BATCHES = 30;
export const MAX_STUDENTS = 1000;

/** Every batch a paid item belongs to. Items from before D-48 have one, in `batchId`. */
export function batchIdsOf(item: { batchId?: unknown; batchIds?: unknown[] | null }): string[] {
  return item.batchIds?.length ? item.batchIds.map(String) : item.batchId ? [String(item.batchId)] : [];
}

/** "2028 Theory + 2 more · Dec 2026", or "12 chosen students". */
export function audienceLabel(item: { visibility: Audience; batchTitles: string[]; month: string | null; studentCount: number }): string {
  if (item.visibility === "PUBLIC") return "Free";
  if (item.visibility === "STUDENTS") return `${item.studentCount} chosen student${item.studentCount === 1 ? "" : "s"}`;
  const [first, ...more] = item.batchTitles;
  const batches = more.length === 1 ? `${first} and ${more[0]}` : more.length ? `${first} + ${more.length} more` : first;
  return `${batches} · ${item.month ? monthLabel(item.month, "short") : ""}`;
}
