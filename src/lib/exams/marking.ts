import "server-only";
import { Types, type QueryFilter } from "mongoose";
import { getDb } from "@/lib/db/mongo";
import { connectDb } from "@/lib/db/mongoose";
import { Exam, type ExamDoc } from "@/models/Exam";
import { Submission } from "@/models/Submission";
import { TO_MARK, isPdfKey, type ExamType } from "./constants";
import { gradeSheet, readAnswers, type SheetAnswer, type SheetLine, type SheetQuestion, type SheetSection } from "./sheet";
import { closeExpiredAttempts, linesOf, sectionsOf, writtenMarksOf } from "./attempts";

export type MarkingRow = {
  id: string;
  examId: string;
  examTitle: string;
  examType: ExamType;
  studentName: string;
  studentCode: string | null;
  pages: number;
  /** The answer is one scanned PDF, not photos (D-31). */
  pdf: boolean;
  status: "SUBMITTED" | "GRADED";
  score: number | null;
  totalMarks: number | null;
  submittedAt: Date | null;
};

async function studentsById(ids: Types.ObjectId[]) {
  const users = await getDb()
    .collection<{ _id: Types.ObjectId; name: string; studentCode?: string }>("auth_user")
    .find({ _id: { $in: ids } }, { projection: { name: 1, studentCode: 1 } })
    .toArray();
  return new Map(users.map((u) => [String(u._id), u]));
}

/** Papers the teacher marks by hand, fully or in part. */
const MARKED_BY_HAND: QueryFilter<ExamDoc> = { $or: [{ type: { $in: ["ESSAY", "SHEET"] } }, { type: "MCQ", "questions.kind": "WRITTEN" }] };

/** Essays, answer sheets and MCQ papers with written questions, oldest first when waiting (fair queue), newest first when marked. */
export async function listMarking(filter: { status: "SUBMITTED" | "GRADED"; examId?: string }): Promise<MarkingRow[]> {
  await connectDb();
  await closeExpiredAttempts();
  const exams = await Exam.find(MARKED_BY_HAND, { title: 1, type: 1 }).lean();
  const examBy = new Map(exams.map((e) => [String(e._id), e]));
  const examIds = filter.examId ? exams.filter((e) => String(e._id) === filter.examId) : exams;
  const subs = await Submission.find({ ...(filter.status === "SUBMITTED" ? TO_MARK : { status: "GRADED" }), examId: { $in: examIds.map((e) => e._id) } }, { teacherFeedback: 0 })
    .sort(filter.status === "SUBMITTED" ? { submittedAt: 1 } : { gradedAt: -1 })
    .limit(200)
    .lean();
  const students = await studentsById(subs.map((s) => s.studentId));
  return subs.map((s) => ({
    id: String(s._id),
    examId: String(s.examId),
    examTitle: examBy.get(String(s.examId))?.title ?? "Deleted exam",
    examType: (examBy.get(String(s.examId))?.type ?? "ESSAY") as ExamType,
    studentName: students.get(String(s.studentId))?.name ?? "Deleted student",
    studentCode: students.get(String(s.studentId))?.studentCode ?? null,
    pages: s.essayImageR2Keys?.length ?? 0,
    pdf: (s.essayImageR2Keys ?? []).some(isPdfKey),
    status: s.status as "SUBMITTED" | "GRADED",
    score: s.score ?? null,
    totalMarks: s.totalMarks ?? null,
    submittedAt: s.submittedAt ?? null,
  }));
}

export async function listMarkedExams() {
  await connectDb();
  const exams = await Exam.find(MARKED_BY_HAND, { title: 1 }).sort({ createdAt: -1 }).lean();
  return exams.map((e) => ({ id: String(e._id), title: e.title }));
}

export type MarkingDetail = MarkingRow & {
  feedback: string;
  correctedKeys: string[];
  examTotal: number;
  nextId: string | null;
  /** Other answers still waiting for marks. */
  waiting: number;
};

/** What to open after this one: the oldest of the same paper, so one paper is marked in a row, then the oldest of any. */
async function nextToMark(current: { _id: Types.ObjectId; examId: Types.ObjectId }): Promise<{ nextId: string | null; waiting: number }> {
  const exams = await Exam.find(MARKED_BY_HAND, { _id: 1 }).lean();
  const others = { ...TO_MARK, _id: { $ne: current._id }, examId: { $in: exams.map((e) => e._id) } };
  const oldest = (filter: object) => Submission.findOne({ ...others, ...filter }, { _id: 1 }).sort({ submittedAt: 1 }).lean();
  const [same, any, waiting] = await Promise.all([oldest({ examId: current.examId }), oldest({}), Submission.countDocuments(others)]);
  const next = same ?? any;
  return { nextId: next ? String(next._id) : null, waiting };
}

export async function getMarking(id: string): Promise<MarkingDetail | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  await connectDb();
  const s = await Submission.findById(id).lean();
  if (!s || (s.status !== "SUBMITTED" && s.status !== "GRADED")) return null;
  const exam = await Exam.findById(s.examId, { title: 1, type: 1, totalMarks: 1 }).lean();
  if (!exam || exam.type !== "ESSAY") return null;
  const students = await studentsById([s.studentId]);
  return {
    id: String(s._id),
    examId: String(s.examId),
    examTitle: exam.title,
    examType: "ESSAY",
    studentName: students.get(String(s.studentId))?.name ?? "Deleted student",
    studentCode: students.get(String(s.studentId))?.studentCode ?? null,
    pages: s.essayImageR2Keys?.length ?? 0,
    pdf: (s.essayImageR2Keys ?? []).some(isPdfKey),
    status: s.status as "SUBMITTED" | "GRADED",
    score: s.score ?? null,
    totalMarks: s.totalMarks ?? null,
    submittedAt: s.submittedAt ?? null,
    feedback: s.teacherFeedback ?? "",
    correctedKeys: s.correctedImageR2Keys ?? [],
    examTotal: exam.totalMarks ?? 100,
    ...(await nextToMark(s)),
  };
}

export type AttemptMarking = {
  id: string;
  examId: string;
  examTitle: string;
  studentName: string;
  studentCode: string | null;
  examType: ExamType;
  /** MCQ questions as the student saw them; empty for an answer sheet. */
  questions: { text: string; hasImage: boolean }[];
  final: boolean;
  score: number;
  totalMarks: number;
  sheet: SheetQuestion[];
  sections: SheetSection[];
  answers: SheetAnswer[];
  lines: SheetLine[];
  feedback: string;
  nextId: string | null;
  /** Other answers still waiting for marks. */
  waiting: number;
};

/** One handed-in MCQ paper or answer sheet for the teacher; null when it isn't one. */
export async function getAttemptMarking(id: string): Promise<AttemptMarking | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  await connectDb();
  const s = await Submission.findById(id).lean();
  if (!s || s.status === "IN_PROGRESS") return null;
  const exam = await Exam.findById(s.examId).lean();
  if (!exam || exam.type === "ESSAY") return null;
  const sheet = linesOf(exam);
  const answers = readAnswers(s);
  const r = gradeSheet(sheet, answers, writtenMarksOf(s));
  const student = (await studentsById([s.studentId])).get(String(s.studentId));
  return {
    id,
    examId: String(exam._id),
    examTitle: exam.title,
    studentName: student?.name ?? "Deleted student",
    studentCode: student?.studentCode ?? null,
    examType: exam.type as ExamType,
    questions: exam.type === "MCQ" ? exam.questions.map((q) => ({ text: q.questionText, hasImage: Boolean(q.questionImageR2Key) })) : [],
    final: r.complete,
    score: r.score,
    totalMarks: r.totalMarks,
    sheet,
    sections: sectionsOf(exam),
    answers,
    lines: r.lines,
    feedback: s.teacherFeedback ?? "",
    ...(await nextToMark(s)),
  };
}
