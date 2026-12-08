import type { Db } from "mongodb";

/**
 * Next student code for an exam year: `STU-2026-001`, `STU-2026-002`, …
 * (plan 0001 D-6). The atomic $inc on `counters` means two sign-ups at the
 * same moment never share a number; the unique index on auth_user.studentCode
 * is the backstop.
 */
export async function nextStudentCode(db: Db, examYear: string): Promise<string> {
  const year = /^\d{4}$/.test(examYear) ? examYear : String(new Date().getFullYear());
  const counter = await db
    .collection<{ _id: string; seq: number }>("counters")
    .findOneAndUpdate(
      { _id: `studentCode:${year}` },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: "after" },
    );
  const seq = counter?.seq ?? 1;
  return `STU-${year}-${String(seq).padStart(3, "0")}`;
}
