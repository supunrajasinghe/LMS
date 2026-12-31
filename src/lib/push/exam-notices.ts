import "server-only";
import type { Types } from "mongoose";
import { closeExpiredAttempts } from "@/lib/exams/attempts";
import { SUBMIT_GRACE_SECONDS } from "@/lib/exams/constants";
import { batchIdsOf } from "@/lib/exams/service";
import { connectDb } from "@/lib/db/mongoose";
import { Exam } from "@/models/Exam";
import { StudentCard } from "@/models/StudentCard";
import { Submission } from "@/models/Submission";
import { sendPush } from "./service";
import { pushText } from "./text";

/** After a longer stop (a deploy, a dead scheduler) an old notice is worse than none. */
const OPEN_WINDOW_MS = 6 * 3600_000;
const RESULTS_WINDOW_MS = 24 * 3600_000;

type Due = { _id: Types.ObjectId; title: string; visibility: string; batchId?: Types.ObjectId; batchIds?: Types.ObjectId[]; studentIds?: Types.ObjectId[]; month?: string };

/** Those who can sit it; null = every student. */
async function audience(exam: Due) {
  if (exam.visibility === "PUBLIC") return null;
  if (exam.visibility === "STUDENTS") return exam.studentIds ?? [];
  return StudentCard.distinct("studentId", { batchId: { $in: batchIdsOf(exam) }, month: exam.month, status: "ACTIVE" });
}

/**
 * Takes the exams whose time has come, one by one. The time itself is written
 * down, so two runs at once send one notice, and a paper moved to a new time
 * gets a new one.
 */
async function* claim(field: "opensAt" | "closesAt", mark: "openNoticeFor" | "resultsNoticeFor", from: Date, to: Date, extra: Record<string, unknown> = {}) {
  for (;;) {
    const exam = await Exam.findOneAndUpdate(
      { isPublished: true, [field]: { $gt: from, $lte: to }, $expr: { $ne: [`$${mark}`, `$${field}`] }, ...extra },
      [{ $set: { [mark]: `$${field}` } }],
      { projection: { title: 1, visibility: 1, batchId: 1, batchIds: 1, studentIds: 1, month: 1 }, timestamps: false, updatePipeline: true },
    ).lean<Due>();
    if (!exam) return;
    yield exam;
  }
}

/** "A paper is open now" to those who can sit it, "Results are out" to those who did. */
export async function sendExamNotices(now = new Date()) {
  await connectDb();
  let opened = 0;
  let results = 0;
  const ago = (ms: number) => new Date(now.getTime() - ms);
  for await (const exam of claim("opensAt", "openNoticeFor", ago(OPEN_WINDOW_MS), now, { $or: [{ closesAt: null }, { closesAt: { $gt: now } }] })) {
    await sendPush(await audience(exam), pushText.paperOpen(String(exam._id), exam.title));
    opened += 1;
  }
  for await (const exam of claim("closesAt", "resultsNoticeFor", ago(RESULTS_WINDOW_MS), ago(SUBMIT_GRACE_SECONDS * 1000))) {
    await closeExpiredAttempts({ examId: exam._id });
    // Papers with written answers still to mark get their notice when the teacher marks them.
    const who = await Submission.distinct("studentId", { examId: exam._id, status: "GRADED" });
    await sendPush(who, pushText.resultsOut(String(exam._id), exam.title));
    results += 1;
  }
  return { opened, results };
}
