import "server-only";
import { connectDb } from "@/lib/db/mongoose";
import { Batch } from "@/models/Batch";
import { Exam } from "@/models/Exam";
import { Submission } from "@/models/Submission";
import type { ExamType } from "./constants";

export type AdminExamRow = {
  id: string;
  title: string;
  type: ExamType;
  visibility: "PUBLIC" | "PAID";
  batchTitle: string | null;
  month: string | null;
  durationMinutes: number;
  totalMarks: number;
  questionCount: number;
  isPublished: boolean;
  attempts: number;
  toMark: number;
  averagePercent: number | null;
};

export async function listAdminExams(): Promise<AdminExamRow[]> {
  await connectDb();
  const [exams, batches, stats] = await Promise.all([
    Exam.find({}, { questions: 0 }).sort({ createdAt: -1 }).limit(300).lean(),
    Batch.find({}, { title: 1 }).lean(),
    Submission.aggregate<{ _id: unknown; attempts: number; toMark: number; avg: number | null }>([
      { $match: { status: { $in: ["SUBMITTED", "GRADED"] } } },
      {
        $group: {
          _id: "$examId",
          attempts: { $sum: 1 },
          toMark: { $sum: { $cond: [{ $eq: ["$status", "SUBMITTED"] }, 1, 0] } },
          avg: { $avg: { $cond: [{ $and: [{ $eq: ["$status", "GRADED"] }, { $gt: ["$totalMarks", 0] }] }, { $divide: ["$score", "$totalMarks"] }, null] } },
        },
      },
    ]),
  ]);
  const counts = await Exam.aggregate<{ _id: unknown; n: number }>([{ $project: { n: { $size: "$questions" } } }]);
  const titles = new Map(batches.map((b) => [String(b._id), b.title]));
  const statBy = new Map(stats.map((s) => [String(s._id), s]));
  const qBy = new Map(counts.map((c) => [String(c._id), c.n]));
  return exams.map((e) => {
    const s = statBy.get(String(e._id));
    return {
      id: String(e._id),
      title: e.title,
      type: e.type as ExamType,
      visibility: e.visibility as "PUBLIC" | "PAID",
      batchTitle: e.batchId ? (titles.get(String(e.batchId)) ?? "Deleted batch") : null,
      month: e.month ?? null,
      durationMinutes: e.durationMinutes,
      totalMarks: e.totalMarks ?? 0,
      questionCount: qBy.get(String(e._id)) ?? 0,
      isPublished: e.isPublished ?? false,
      attempts: s?.attempts ?? 0,
      toMark: s?.toMark ?? 0,
      averagePercent: s?.avg == null ? null : Math.round(s.avg * 100),
    };
  });
}

export type EditableQuestion = {
  questionText: string;
  questionImageR2Key: string | null;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
};

export type EditableExam = {
  id: string;
  title: string;
  instructions: string;
  type: ExamType;
  visibility: "PUBLIC" | "PAID";
  batchId: string;
  month: string;
  durationMinutes: number;
  totalMarks: number | null;
  paperKey: string;
  paperFileName: string;
  questions: EditableQuestion[];
  isPublished: boolean;
  attempts: number;
};

export async function getEditableExam(id: string): Promise<EditableExam | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  await connectDb();
  const [e, attempts] = await Promise.all([Exam.findById(id).lean(), Submission.countDocuments({ examId: id })]);
  if (!e) return null;
  return {
    id: String(e._id),
    title: e.title,
    instructions: e.instructions ?? "",
    type: e.type as ExamType,
    visibility: e.visibility as "PUBLIC" | "PAID",
    batchId: e.batchId ? String(e.batchId) : "",
    month: e.month ?? "",
    durationMinutes: e.durationMinutes,
    totalMarks: e.totalMarks ?? null,
    paperKey: e.paperR2Key ?? "",
    paperFileName: e.paperFileName ?? "",
    questions: e.questions.map((q) => ({
      questionText: q.questionText,
      questionImageR2Key: q.questionImageR2Key ?? null,
      options: [...q.options],
      correctOptionIndex: q.correctOptionIndex,
      explanation: q.explanation ?? "",
    })),
    isPublished: e.isPublished ?? false,
    attempts,
  };
}
