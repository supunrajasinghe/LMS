import "server-only";
import { cache } from "react";
import { connectDb } from "@/lib/db/mongoose";
import { TO_MARK } from "@/lib/exams/constants";
import { Payment } from "@/models/Payment";
import { Submission } from "@/models/Submission";

const SLIPS = { status: "PENDING", method: "BANK_SLIP" } as const;

/** The teacher's work that is waiting: shown in the menu on every page, and first on the home page. */
export const adminWaiting = cache(async () => {
  await connectDb();
  const [slips, toMark] = await Promise.all([
    // Slips, not months: a three-month slip is one thing to approve.
    Payment.aggregate<{ n: number }>([{ $match: SLIPS }, { $group: { _id: { $ifNull: ["$groupId", "$_id"] } } }, { $count: "n" }]),
    Submission.countDocuments(TO_MARK),
  ]);
  return { slips: slips[0]?.n ?? 0, toMark };
});

/** How long the oldest of each has waited. */
export async function oldestWaiting() {
  await connectDb();
  const [slip, answer] = await Promise.all([
    Payment.findOne(SLIPS, { createdAt: 1 }).sort({ createdAt: 1 }).lean<{ createdAt: Date }>(),
    Submission.findOne(TO_MARK, { submittedAt: 1 }).sort({ submittedAt: 1 }).lean<{ submittedAt?: Date }>(),
  ]);
  return { slip: slip?.createdAt ?? null, answer: answer?.submittedAt ?? null };
}
