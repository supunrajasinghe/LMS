import "server-only";
// Timed papers (MCQ and answer sheets): start, save, hand in, mark (plan 0001 D-18, D-38 – D-42).
import { Types, type QueryFilter } from "mongoose";
import { connectDb } from "@/lib/db/mongoose";
import { Exam, type ExamDoc } from "@/models/Exam";
import { Submission, type SubmissionDoc } from "@/models/Submission";
import { SUBMIT_GRACE_SECONDS } from "./constants";
import { ExamError, ExamNotFoundError, findSubmission, graceDeadline, isId, requireExam, TimeUpError, type ExamLean, type SubmissionLean, type Viewer } from "./service";
import { cleanSheetAnswer, gradeSheet, questionLine, readAnswers, resultsReleased, sheetDeadline, sheetPhase, type SheetKind, type SheetQuestion, type SheetSection, type WritingSpace, type WrittenMark } from "./sheet";

/** The lines to mark: an answer sheet's rows or an MCQ paper's questions ([] for an essay). */
export function linesOf(exam: Pick<ExamDoc, "type"> & Partial<Pick<ExamDoc, "sheet" | "questions">>): SheetQuestion[] {
  if (exam.type === "MCQ") return (exam.questions ?? []).map(questionLine);
  return (exam.sheet ?? []).map((q) => ({
    kind: q.kind as SheetKind,
    optionCount: q.optionCount,
    marks: q.marks,
    correct: [...(q.correct ?? [])],
    modelAnswer: q.modelAnswer ?? "",
    ...(q.kind === "WRITTEN" ? { space: (q.space ?? "SHORT") as WritingSpace } : {}),
  }));
}

/** An answer sheet's named parts; [] for other papers. */
export function sectionsOf(exam: Partial<Pick<ExamDoc, "sheetSections">>): SheetSection[] {
  return (exam.sheetSections ?? []).map((s) => ({ title: s.title, start: s.start }));
}

export function writtenMarksOf(sub: Pick<SubmissionDoc, "writtenMarks">): WrittenMark[] {
  return (sub.writtenMarks ?? []).map((m) => ({ questionIndex: m.questionIndex, marks: m.marks }));
}

/** An MCQ paper or answer sheet the viewer may open. */
async function requireTimed(viewer: Viewer, examId: string): Promise<ExamLean> {
  const exam = await requireExam(viewer, examId);
  if (exam.type === "ESSAY") throw new ExamNotFoundError("Exam not found.");
  return exam;
}

/** Starts the student's clock once, inside the opening window (D-39). */
export async function startAttempt(viewer: Viewer, examId: string): Promise<void> {
  const exam = await requireTimed(viewer, examId);
  if (await findSubmission(examId, viewer.id)) return;
  if (linesOf(exam).length === 0) throw new ExamError("This exam has no questions yet.");
  const now = new Date();
  const phase = sheetPhase(exam, now);
  if (phase === "BEFORE") throw new ExamError("This paper is not open yet.");
  if (phase === "CLOSED") throw new ExamError("This paper has closed.");
  try {
    await Submission.create({
      examId: exam._id,
      studentId: new Types.ObjectId(viewer.id),
      status: "IN_PROGRESS",
      startedAt: now,
      deadlineAt: sheetDeadline(now, exam.durationMinutes, exam.closesAt),
      totalMarks: exam.totalMarks,
    });
  } catch (error) {
    // A double tap: the first one started it.
    if ((error as { code?: number }).code !== 11000) throw error;
  }
}

/** Saves one answer while the clock (plus grace) is running. Atomic. */
export async function saveAnswer(viewer: Viewer, examId: string, questionIndex: number, input: { selected: number[]; text: string }) {
  const exam = await requireTimed(viewer, examId);
  const q = linesOf(exam)[questionIndex];
  const answer = q && cleanSheetAnswer(q, input);
  if (!answer) throw new ExamError("Bad answer.");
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
          sheetAnswers: {
            $concatArrays: [
              { $filter: { input: { $ifNull: ["$sheetAnswers", []] }, cond: { $ne: ["$$this.questionIndex", questionIndex] } } },
              // $literal: a student's text such as "$score" must stay text, not become a field path.
              { $literal: [{ questionIndex, ...answer }] },
            ],
          },
        },
      },
    ],
    { updatePipeline: true },
  );
  if (res.matchedCount === 0) throw new TimeUpError("Time is up — your answers were submitted.");
}

/**
 * Works out one handed-in paper's marks and status from the current key and
 * the teacher's marks. Retries when the exam or the answers changed meanwhile,
 * so a key saved at the same moment is never lost.
 */
export async function settleAttempt(submissionId: Types.ObjectId): Promise<SubmissionLean | null> {
  for (let attempt = 0; ; attempt++) {
    const sub = await Submission.findById(submissionId).lean<SubmissionLean & { updatedAt: Date }>();
    if (!sub || sub.status === "IN_PROGRESS") return sub;
    const exam = await Exam.findById(sub.examId).lean<ExamLean & { updatedAt: Date }>();
    if (!exam) return sub;
    const r = gradeSheet(linesOf(exam), readAnswers(sub), writtenMarksOf(sub));
    const status = r.complete ? "GRADED" : "SUBMITTED";
    const same = sub.status === status && (sub.score ?? null) === (r.complete ? r.score : null) && sub.totalMarks === r.totalMarks && sub.needsMarking === r.needsMarking;
    let current: SubmissionLean | null = sub;
    if (!same) {
      const set = { status, totalMarks: r.totalMarks, needsMarking: r.needsMarking };
      current = await Submission.findOneAndUpdate(
        { _id: sub._id, updatedAt: sub.updatedAt },
        r.complete ? { $set: { ...set, score: r.score, gradedAt: sub.gradedAt ?? new Date() } } : { $set: set, $unset: { score: "", gradedAt: "" } },
        { returnDocument: "after" },
      ).lean<SubmissionLean>();
    }
    const now = await Exam.findById(sub.examId, { updatedAt: 1 }).lean<{ updatedAt: Date }>();
    if (current && now?.updatedAt.getTime() === exam.updatedAt.getTime()) return current;
    if (attempt >= 4) return Submission.findById(submissionId).lean<SubmissionLean>();
  }
}

/** Hands in an open attempt, then marks it. */
async function handIn(sub: SubmissionLean): Promise<SubmissionLean | null> {
  const submittedAt = new Date(Math.min(Date.now(), graceDeadline(sub).getTime()));
  await Submission.updateOne({ _id: sub._id, status: "IN_PROGRESS" }, { $set: { status: "SUBMITTED", submittedAt } });
  return settleAttempt(sub._id);
}

export async function submitAttempt(viewer: Viewer, examId: string): Promise<void> {
  await requireTimed(viewer, examId);
  const sub = await findSubmission(examId, viewer.id);
  if (!sub) throw new ExamError("Start the exam first.");
  if (sub.status === "IN_PROGRESS") await handIn(sub);
}

/** The student's own attempt, handed in if its time ran out. */
export async function myAttempt(examId: string, studentId: string): Promise<SubmissionLean | null> {
  const sub = await findSubmission(examId, studentId);
  if (!sub) return null;
  if (sub.status === "IN_PROGRESS") return graceDeadline(sub) > new Date() ? sub : handIn(sub);
  return sub.status === "SUBMITTED" ? settleAttempt(sub._id) : sub;
}

/** Hands in every attempt whose time ran out (a closed tab never submits itself). */
export async function closeExpiredAttempts(filter: QueryFilter<SubmissionDoc> = {}): Promise<void> {
  await connectDb();
  const expired = await Submission.find({
    ...filter,
    status: "IN_PROGRESS",
    deadlineAt: { $lte: new Date(Date.now() - SUBMIT_GRACE_SECONDS * 1000) },
  }).lean<SubmissionLean[]>();
  await inChunks(expired, handIn);
}

async function inChunks<T>(items: T[], run: (item: T) => Promise<unknown>, size = 25) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(run));
}

/**
 * After the teacher saved a paper students already opened: running clocks
 * follow the new times, and every paper handed in is marked again (D-41).
 */
export async function applyExamChanges(examId: string): Promise<void> {
  const exam = await Exam.findById(examId).lean<ExamLean>();
  if (!exam) return;
  await closeExpiredAttempts({ examId: exam._id });
  const subs = await Submission.find({ examId: exam._id }, { status: 1, startedAt: 1 }).lean();
  await inChunks(subs, async (s) => {
    if (s.status !== "IN_PROGRESS") return settleAttempt(s._id);
    const deadlineAt = sheetDeadline(s.startedAt!, exam.durationMinutes, exam.closesAt);
    return Submission.updateOne({ _id: s._id, status: "IN_PROGRESS" }, { $set: { deadlineAt } });
  });
}

/** Saves the teacher's marks for the written answers. */
export async function markWritten(input: { submissionId: string; adminId: string; marks: WrittenMark[]; feedback: string }) {
  if (!isId(input.submissionId)) throw new ExamError("Not found.");
  await connectDb();
  const sub = await Submission.findById(input.submissionId).lean<SubmissionLean>();
  if (!sub || sub.status === "IN_PROGRESS") throw new ExamError("Nothing to mark.");
  const exam = await Exam.findById(sub.examId).lean<ExamLean>();
  if (!exam || exam.type === "ESSAY") throw new ExamError("Not a timed paper.");
  const sheet = linesOf(exam);
  const given = new Map(input.marks.map((m) => [m.questionIndex, m.marks]));
  const writtenMarks: WrittenMark[] = [];
  for (const a of readAnswers(sub)) {
    const q = sheet[a.questionIndex];
    if (q?.kind !== "WRITTEN" || !a.text.trim()) continue;
    const marks = given.get(a.questionIndex);
    if (marks === undefined) throw new ExamError(`Give marks for question ${a.questionIndex + 1}.`);
    if (!Number.isFinite(marks) || marks < 0 || marks > q.marks) throw new ExamError(`Question ${a.questionIndex + 1}: marks must be between 0 and ${q.marks}.`);
    writtenMarks.push({ questionIndex: a.questionIndex, marks });
  }
  await Submission.updateOne(
    { _id: sub._id },
    { $set: { writtenMarks, teacherFeedback: input.feedback.trim().slice(0, 4000), gradedBy: new Types.ObjectId(input.adminId) } },
  );
  const after = await settleAttempt(sub._id);
  const final = after?.status === "GRADED";
  return {
    final,
    released: resultsReleased(exam),
    firstGrade: sub.status === "SUBMITTED" && final,
    studentId: String(sub.studentId),
    examId: String(sub.examId),
    examTitle: exam.title,
    score: after?.score ?? 0,
    total: after?.totalMarks ?? 0,
  };
}
