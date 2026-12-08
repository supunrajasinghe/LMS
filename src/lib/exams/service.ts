import "server-only";
import { Types } from "mongoose";
import { hasActiveCard } from "@/lib/cards/service";
import { connectDb } from "@/lib/db/mongoose";
import { storage } from "@/lib/storage";
import { Exam, type ExamDoc } from "@/models/Exam";
import { Submission, type SubmissionDoc } from "@/models/Submission";
import { MAX_ANSWER_PHOTOS, MAX_CORRECTED_PHOTOS, SUBMIT_GRACE_SECONDS, isPdfKey } from "./constants";
import { gradeMcq } from "./grading";

export class ExamError extends Error {}

type Viewer = { id: string; role?: string | null };
export type ExamLean = ExamDoc & { _id: Types.ObjectId; createdAt: Date };
export type SubmissionLean = SubmissionDoc & { _id: Types.ObjectId };

const isId = (id: string) => /^[a-f0-9]{24}$/.test(id);

export async function loadExam(id: string): Promise<ExamLean | null> {
  if (!isId(id)) return null;
  await connectDb();
  return Exam.findById(id).lean<ExamLean>();
}

/**
 * Who may open an exam: teachers always; students only a published exam
 * that is free, or paid with an ACTIVE card for its batch + month (spec §5).
 */
export async function canAccessExam(viewer: Viewer, exam: ExamLean): Promise<boolean> {
  if (viewer.role === "ADMIN") return true;
  if (viewer.role !== "STUDENT" || !exam.isPublished) return false;
  if (exam.visibility === "PUBLIC") return true;
  return hasActiveCard(viewer.id, String(exam.batchId), exam.month ?? "");
}

async function requireExam(viewer: Viewer, examId: string, type?: "MCQ" | "ESSAY") {
  const exam = await loadExam(examId);
  if (!exam || (type && exam.type !== type)) throw new ExamError("Exam not found.");
  if (!(await canAccessExam(viewer, exam))) throw new ExamError("This exam is locked for you.");
  return exam;
}

export async function findSubmission(examId: string, studentId: string): Promise<SubmissionLean | null> {
  await connectDb();
  return Submission.findOne({ examId: new Types.ObjectId(examId), studentId: new Types.ObjectId(studentId) }).lean<SubmissionLean>();
}

/* ---------- MCQ ---------- */

/** Starts the clock once; a second call returns the same attempt (D-17, D-18). */
export async function startMcq(viewer: Viewer, examId: string): Promise<SubmissionLean> {
  const exam = await requireExam(viewer, examId, "MCQ");
  if (exam.questions.length === 0) throw new ExamError("This exam has no questions yet.");
  const existing = await findSubmission(examId, viewer.id);
  if (existing) return finalizeIfExpired(existing, exam);
  const now = new Date();
  try {
    const created = await Submission.create({
      examId: exam._id,
      studentId: new Types.ObjectId(viewer.id),
      status: "IN_PROGRESS",
      startedAt: now,
      deadlineAt: new Date(now.getTime() + exam.durationMinutes * 60_000),
      totalMarks: exam.questions.length,
    });
    return created.toObject() as SubmissionLean;
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return (await findSubmission(examId, viewer.id))!;
    throw error;
  }
}

function graceDeadline(sub: { deadlineAt?: Date | null }) {
  return new Date((sub.deadlineAt?.getTime() ?? 0) + SUBMIT_GRACE_SECONDS * 1000);
}

/** Saves one answer while the clock (plus grace) is running. Atomic. */
export async function saveMcqAnswer(viewer: Viewer, examId: string, questionIndex: number, optionIndex: number) {
  const exam = await requireExam(viewer, examId, "MCQ");
  const q = exam.questions[questionIndex];
  if (!q || optionIndex < 0 || optionIndex >= q.options.length) throw new ExamError("Bad answer.");
  const res = await Submission.updateOne(
    {
      examId: exam._id,
      studentId: new Types.ObjectId(viewer.id),
      status: "IN_PROGRESS",
      deadlineAt: { $gt: new Date(Date.now() - SUBMIT_GRACE_SECONDS * 1000) },
    },
    [
      {
        $set: {
          mcqAnswers: {
            $concatArrays: [
              { $filter: { input: "$mcqAnswers", cond: { $ne: ["$$this.questionIndex", questionIndex] } } },
              [{ questionIndex, selectedOptionIndex: optionIndex }],
            ],
          },
        },
      },
    ],
    // Mongoose 9 refuses pipeline updates unless asked for explicitly.
    { updatePipeline: true },
  );
  if (res.matchedCount === 0) throw new ExamError("Time is up — your answers were submitted.");
}

async function gradeAttempt(sub: SubmissionLean, exam: ExamLean): Promise<SubmissionLean> {
  const { score, totalMarks } = gradeMcq(exam.questions, sub.mcqAnswers ?? []);
  const submittedAt = new Date(Math.min(Date.now(), graceDeadline(sub).getTime()));
  const updated = await Submission.findOneAndUpdate(
    { _id: sub._id, status: "IN_PROGRESS" },
    { $set: { status: "GRADED", score, totalMarks, submittedAt, gradedAt: submittedAt } },
    { returnDocument: "after" },
  ).lean<SubmissionLean>();
  return updated ?? (await Submission.findById(sub._id).lean<SubmissionLean>())!;
}

/** An attempt whose time (plus grace) ran out is graded with what was saved. */
export async function finalizeIfExpired(sub: SubmissionLean, exam: ExamLean): Promise<SubmissionLean> {
  if (sub.status !== "IN_PROGRESS" || graceDeadline(sub) > new Date()) return sub;
  return gradeAttempt(sub, exam);
}

export async function submitMcq(viewer: Viewer, examId: string): Promise<SubmissionLean> {
  const exam = await requireExam(viewer, examId, "MCQ");
  const sub = await findSubmission(examId, viewer.id);
  if (!sub) throw new ExamError("Start the exam first.");
  if (sub.status !== "IN_PROGRESS") return sub;
  return gradeAttempt(sub, exam);
}

/* ---------- essay ---------- */

/** Sends (or, until marked, replaces) the answer photos. */
export async function submitEssay(viewer: Viewer, examId: string, keys: string[]) {
  const exam = await requireExam(viewer, examId, "ESSAY");
  if (keys.length === 0) throw new ExamError("Add at least one photo of your answers, or a PDF.");
  if (keys.length > MAX_ANSWER_PHOTOS) throw new ExamError(`At most ${MAX_ANSWER_PHOTOS} photos.`);
  // Photos or one PDF, never both (D-31).
  if (keys.some(isPdfKey) && keys.length > 1) throw new ExamError("Send either photos or one PDF, not both.");
  const existing = await findSubmission(examId, viewer.id);
  if (existing?.status === "GRADED") throw new ExamError("This paper is already marked.");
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
  return { firstGrade: sub.status === "SUBMITTED", studentId: String(sub.studentId), examTitle: exam.title, score: input.score, total };
}
