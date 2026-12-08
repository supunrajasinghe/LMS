import "server-only";
import { Types } from "mongoose";
import { connectDb } from "@/lib/db/mongoose";
import { Batch } from "@/models/Batch";
import { Exam } from "@/models/Exam";
import { StudentCard } from "@/models/StudentCard";
import { Submission } from "@/models/Submission";
import type { ExamType, SubmissionStatus } from "./constants";
import { percent } from "./grading";

export type StudentExamRow = {
  id: string;
  title: string;
  type: ExamType;
  visibility: "PUBLIC" | "PAID";
  batchId: string | null;
  batchTitle: string | null;
  month: string | null;
  durationMinutes: number;
  totalMarks: number;
  unlocked: boolean;
  status: SubmissionStatus | null;
  percent: number | null;
  score: number | null;
};

/**
 * Published exams for a student: free ones, paid ones they have an ACTIVE
 * card for (unlocked), and paid ones in batches they belong to (locked).
 */
export async function listStudentExams(studentId: string, filter: { batchId?: string; month?: string } = {}): Promise<StudentExamRow[]> {
  await connectDb();
  const sid = new Types.ObjectId(studentId);
  const cards = await StudentCard.find({ studentId: sid }, { batchId: 1, month: 1, status: 1 }).lean();
  const active = new Set(cards.filter((c) => c.status === "ACTIVE").map((c) => `${c.batchId}:${c.month}`));
  const myBatches = [...new Set(cards.map((c) => String(c.batchId)))].map((id) => new Types.ObjectId(id));

  const q: Record<string, unknown> = { isPublished: true, $or: [{ visibility: "PUBLIC" }, { visibility: "PAID", batchId: { $in: myBatches } }] };
  if (filter.batchId && filter.month) Object.assign(q, { visibility: "PAID", batchId: new Types.ObjectId(filter.batchId), month: filter.month });
  const [exams, batches] = await Promise.all([
    Exam.find(q, { questions: 0 }).sort({ createdAt: -1 }).limit(200).lean(),
    Batch.find({}, { title: 1 }).lean(),
  ]);
  const subs = await Submission.find({ studentId: sid, examId: { $in: exams.map((e) => e._id) } }).lean();
  const subBy = new Map(subs.map((s) => [String(s.examId), s]));
  const titles = new Map(batches.map((b) => [String(b._id), b.title]));
  return exams.map((e) => {
    const s = subBy.get(String(e._id));
    return {
      id: String(e._id),
      title: e.title,
      type: e.type as ExamType,
      visibility: e.visibility as "PUBLIC" | "PAID",
      batchId: e.batchId ? String(e.batchId) : null,
      batchTitle: e.batchId ? (titles.get(String(e.batchId)) ?? null) : null,
      month: e.month ?? null,
      durationMinutes: e.durationMinutes,
      totalMarks: e.totalMarks ?? 0,
      unlocked: e.visibility === "PUBLIC" || active.has(`${e.batchId}:${e.month}`),
      status: (s?.status as SubmissionStatus | undefined) ?? null,
      score: s?.status === "GRADED" ? (s.score ?? 0) : null,
      percent: s?.status === "GRADED" ? percent(s.score, s.totalMarks) : null,
    };
  });
}

/** Average % over graded work, and how many unlocked exams are not done yet. */
export async function studentExamStats(studentId: string) {
  const rows = await listStudentExams(studentId);
  const graded = rows.filter((r) => r.percent !== null);
  return {
    toDo: rows.filter((r) => r.unlocked && (r.status === null || r.status === "IN_PROGRESS")).length,
    averagePercent: graded.length ? Math.round(graded.reduce((n, r) => n + r.percent!, 0) / graded.length) : null,
  };
}
