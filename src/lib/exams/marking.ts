import "server-only";
import { Types } from "mongoose";
import { getDb } from "@/lib/db/mongo";
import { connectDb } from "@/lib/db/mongoose";
import { Exam } from "@/models/Exam";
import { Submission } from "@/models/Submission";
import { isPdfKey } from "./constants";

export type MarkingRow = {
  id: string;
  examId: string;
  examTitle: string;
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

/** Essay submissions, oldest first when waiting (fair queue), newest first when marked. */
export async function listMarking(filter: { status: "SUBMITTED" | "GRADED"; examId?: string }): Promise<MarkingRow[]> {
  await connectDb();
  const essayIds = (await Exam.find({ type: "ESSAY" }, { _id: 1, title: 1 }).lean());
  const titles = new Map(essayIds.map((e) => [String(e._id), e.title]));
  const q: Record<string, unknown> = { status: filter.status, examId: { $in: essayIds.map((e) => e._id) } };
  if (filter.examId && /^[a-f0-9]{24}$/.test(filter.examId)) q.examId = new Types.ObjectId(filter.examId);
  const subs = await Submission.find(q, { teacherFeedback: 0 })
    .sort(filter.status === "SUBMITTED" ? { submittedAt: 1 } : { gradedAt: -1 })
    .limit(200)
    .lean();
  const students = await studentsById(subs.map((s) => s.studentId));
  return subs.map((s) => ({
    id: String(s._id),
    examId: String(s.examId),
    examTitle: titles.get(String(s.examId)) ?? "Deleted exam",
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

export async function listEssayExams() {
  await connectDb();
  const exams = await Exam.find({ type: "ESSAY" }, { title: 1 }).sort({ createdAt: -1 }).lean();
  return exams.map((e) => ({ id: String(e._id), title: e.title }));
}

export type MarkingDetail = MarkingRow & {
  feedback: string;
  correctedKeys: string[];
  examTotal: number;
  nextId: string | null;
};

export async function getMarking(id: string): Promise<MarkingDetail | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  await connectDb();
  const s = await Submission.findById(id).lean();
  if (!s || (s.status !== "SUBMITTED" && s.status !== "GRADED")) return null;
  const exam = await Exam.findById(s.examId, { title: 1, type: 1, totalMarks: 1 }).lean();
  if (!exam || exam.type !== "ESSAY") return null;
  const students = await studentsById([s.studentId]);
  const next = await Submission.findOne(
    { status: "SUBMITTED", _id: { $ne: s._id }, examId: { $in: (await Exam.find({ type: "ESSAY" }, { _id: 1 }).lean()).map((e) => e._id) } },
    { _id: 1 },
  ).sort({ submittedAt: 1 }).lean();
  return {
    id: String(s._id),
    examId: String(s.examId),
    examTitle: exam.title,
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
    nextId: next ? String(next._id) : null,
  };
}
