import "server-only";
import { Types } from "mongoose";
import { hasActiveCard } from "@/lib/cards/service";
import { connectDb } from "@/lib/db/mongoose";
import { storage } from "@/lib/storage";
import { Exam, type ExamDoc } from "@/models/Exam";
import { Submission, type SubmissionDoc } from "@/models/Submission";
import { verifyUpload } from "@/lib/uploads/server";
import { MAX_ANSWER_PHOTOS, MAX_CORRECTED_PHOTOS, SUBMIT_GRACE_SECONDS, isPdfKey, type ExamType } from "./constants";

export class ExamError extends Error {}
/** The paper doesn't exist (for this student). */
export class ExamNotFoundError extends ExamError {}
/** A paid paper without an active card. */
export class ExamLockedError extends ExamError {}
/** The clock ran out before this answer arrived. */
export class TimeUpError extends ExamError {}

export type Viewer = { id: string; role?: string | null };
export type ExamLean = ExamDoc & { _id: Types.ObjectId; createdAt: Date };
export type SubmissionLean = SubmissionDoc & { _id: Types.ObjectId };

export const isId = (id: string) => /^[a-f0-9]{24}$/.test(id);

export async function loadExam(id: string): Promise<ExamLean | null> {
  if (!isId(id)) return null;
  await connectDb();
  return Exam.findById(id).lean<ExamLean>();
}

/** Every batch a paid paper belongs to. Papers from before D-48 have one, in `batchId`. */
export function batchIdsOf(exam: { batchId?: unknown; batchIds?: unknown[] | null }): string[] {
  return exam.batchIds?.length ? exam.batchIds.map(String) : exam.batchId ? [String(exam.batchId)] : [];
}

/**
 * Who may open an exam: teachers always; students only a published exam that
 * is free, or paid with an ACTIVE card for its month in one of its batches
 * (spec §5), or given to them by name. Who already started a given paper
 * keeps it, so nobody loses an answer or a mark when the list changes.
 */
export async function canAccessExam(viewer: Viewer, exam: ExamLean): Promise<boolean> {
  if (viewer.role === "ADMIN") return true;
  if (viewer.role !== "STUDENT" || !exam.isPublished) return false;
  if (exam.visibility === "PUBLIC") return true;
  if (exam.visibility === "STUDENTS") {
    return (exam.studentIds ?? []).some((id) => String(id) === viewer.id) || Boolean(await findSubmission(String(exam._id), viewer.id));
  }
  return hasActiveCard(viewer.id, batchIdsOf(exam), exam.month ?? "");
}

export async function requireExam(viewer: Viewer, examId: string, type?: ExamType) {
  const exam = await loadExam(examId);
  if (!exam || (type && exam.type !== type)) throw new ExamNotFoundError("Exam not found.");
  if (!(await canAccessExam(viewer, exam))) {
    // A paper for other students is not theirs to know about; no card would open it.
    if (exam.visibility === "STUDENTS") throw new ExamNotFoundError("Exam not found.");
    throw new ExamLockedError("This exam is locked for you.");
  }
  return exam;
}

export async function findSubmission(examId: string, studentId: string): Promise<SubmissionLean | null> {
  await connectDb();
  return Submission.findOne({ examId: new Types.ObjectId(examId), studentId: new Types.ObjectId(studentId) }).lean<SubmissionLean>();
}

/** When a saved answer or a hand-in is refused: the deadline plus a slow phone's last save. */
export function graceDeadline(sub: { deadlineAt?: Date | null }) {
  return new Date((sub.deadlineAt?.getTime() ?? 0) + SUBMIT_GRACE_SECONDS * 1000);
}

/* ---------- essay ---------- */

/** Sends (or, until marked, replaces) the answer photos. New uploads are checked; UploadError when one is missing or not theirs. */
export async function submitEssay(viewer: Viewer, examId: string, keys: string[]) {
  const exam = await requireExam(viewer, examId, "ESSAY");
  if (keys.length === 0) throw new ExamError("Add at least one photo of your answers, or a PDF.");
  if (keys.length > MAX_ANSWER_PHOTOS) throw new ExamError(`At most ${MAX_ANSWER_PHOTOS} photos.`);
  // Photos or one PDF, never both (D-31).
  if (keys.some(isPdfKey) && keys.length > 1) throw new ExamError("Send either photos or one PDF, not both.");
  const existing = await findSubmission(examId, viewer.id);
  if (existing?.status === "GRADED") throw new ExamError("This paper is already marked.");
  const known = new Set(existing?.essayImageR2Keys ?? []);
  await Promise.all(keys.filter((k) => !known.has(k)).map((k) => verifyUpload(isPdfKey(k) ? "answer-pdf" : "answer", viewer.id, k)));
  await Submission.updateOne(
    { examId: exam._id, studentId: new Types.ObjectId(viewer.id) },
    {
      $set: { status: "SUBMITTED", essayImageR2Keys: keys, submittedAt: new Date(), totalMarks: exam.totalMarks },
    },
    { upsert: true },
  );
  // Photos dropped from a re-submission are deleted.
  const dropped = (existing?.essayImageR2Keys ?? []).filter((k) => !keys.includes(k));
  await Promise.all(dropped.map((k) => storage().delete("private", k).catch(() => {})));
}

export async function gradeEssay(input: {
  submissionId: string;
  adminId: string;
  score: number;
  feedback: string;
  correctedKeys: string[];
}) {
  if (!isId(input.submissionId)) throw new ExamError("Not found.");
  await connectDb();
  const sub = await Submission.findById(input.submissionId).lean<SubmissionLean>();
  if (!sub || (sub.status !== "SUBMITTED" && sub.status !== "GRADED")) throw new ExamError("Nothing to mark.");
  const exam = await Exam.findById(sub.examId, { type: 1, totalMarks: 1, title: 1 }).lean();
  if (!exam || exam.type !== "ESSAY") throw new ExamError("Not an essay paper.");
  const total = exam.totalMarks ?? sub.totalMarks ?? 100;
  if (!Number.isFinite(input.score) || input.score < 0 || input.score > total) {
    throw new ExamError(`Marks must be between 0 and ${total}.`);
  }
  if (input.correctedKeys.length > MAX_CORRECTED_PHOTOS) throw new ExamError("Too many corrected images.");
  await Submission.updateOne(
    { _id: sub._id },
    {
      $set: {
        status: "GRADED",
        score: input.score,
        totalMarks: total,
        teacherFeedback: input.feedback.trim().slice(0, 4000),
        correctedImageR2Keys: input.correctedKeys,
        gradedBy: new Types.ObjectId(input.adminId),
        gradedAt: new Date(),
      },
    },
  );
  const dropped = (sub.correctedImageR2Keys ?? []).filter((k) => !input.correctedKeys.includes(k));
  await Promise.all(dropped.map((k) => storage().delete("private", k).catch(() => {})));
  // Re-marking a paper does not text the student again.
  return { firstGrade: sub.status === "SUBMITTED", studentId: String(sub.studentId), examId: String(sub.examId), examTitle: exam.title, score: input.score, total };
}
