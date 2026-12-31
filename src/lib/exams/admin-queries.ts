import "server-only";
import { connectDb } from "@/lib/db/mongoose";
import { Batch } from "@/models/Batch";
import { Exam } from "@/models/Exam";
import { Submission } from "@/models/Submission";
import { toDateTimeInput } from "@/lib/months";
import { studentHits, type StudentHit } from "@/lib/students/queries";
import { MAX_EXAM_STUDENTS, type ExamType, type ExamVisibility } from "./constants";
import { batchIdsOf } from "./service";
import { missingKey, questionLine, type SheetKind, type SheetQuestion, type SheetSection } from "./sheet";
import { closeExpiredAttempts, linesOf, sectionsOf } from "./attempts";

export type AdminExamRow = {
  id: string;
  title: string;
  type: ExamType;
  visibility: ExamVisibility;
  /** PAID */
  batchTitles: string[];
  /** STUDENTS */
  studentCount: number;
  month: string | null;
  durationMinutes: number;
  totalMarks: number;
  questionCount: number;
  isPublished: boolean;
  attempts: number;
  toMark: number;
  averagePercent: number | null;
  /** Some answers are marked by hand. */
  hasWritten: boolean;
  /** When it opens and closes, and how many answer-sheet questions have no key yet. */
  opensAt: Date | null;
  closesAt: Date | null;
  missingKey: number;
};

export async function listAdminExams(): Promise<AdminExamRow[]> {
  await connectDb();
  await closeExpiredAttempts();
  const [exams, batches, stats] = await Promise.all([
    Exam.find({}, { questions: 0 }).sort({ createdAt: -1 }).limit(300).lean(),
    Batch.find({}, { title: 1 }).lean(),
    Submission.aggregate<{ _id: unknown; attempts: number; toMark: number; avg: number | null }>([
      { $match: { status: { $in: ["SUBMITTED", "GRADED"] } } },
      {
        $group: {
          _id: "$examId",
          attempts: { $sum: 1 },
          toMark: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "SUBMITTED"] }, { $ne: ["$needsMarking", false] }] }, 1, 0] } },
          avg: { $avg: { $cond: [{ $and: [{ $eq: ["$status", "GRADED"] }, { $gt: ["$totalMarks", 0] }] }, { $divide: ["$score", "$totalMarks"] }, null] } },
        },
      },
    ]),
  ]);
  const counts = await Exam.aggregate<{ _id: unknown; n: number; written: boolean }>([
    { $project: { n: { $size: "$questions" }, written: { $in: ["WRITTEN", { $concatArrays: [{ $ifNull: ["$questions.kind", []] }, { $ifNull: ["$sheet.kind", []] }] }] } } },
  ]);
  const titles = new Map(batches.map((b) => [String(b._id), b.title]));
  const statBy = new Map(stats.map((s) => [String(s._id), s]));
  const countBy = new Map(counts.map((c) => [String(c._id), c]));
  return exams.map((e) => {
    const s = statBy.get(String(e._id));
    return {
      id: String(e._id),
      title: e.title,
      type: e.type as ExamType,
      visibility: e.visibility as ExamVisibility,
      batchTitles: batchIdsOf(e).map((id) => titles.get(id) ?? "Deleted batch"),
      studentCount: e.studentIds?.length ?? 0,
      month: e.month ?? null,
      durationMinutes: e.durationMinutes,
      totalMarks: e.totalMarks ?? 0,
      questionCount: e.type === "SHEET" ? linesOf(e).length : (countBy.get(String(e._id))?.n ?? 0),
      hasWritten: countBy.get(String(e._id))?.written ?? false,
      isPublished: e.isPublished ?? false,
      attempts: s?.attempts ?? 0,
      toMark: s?.toMark ?? 0,
      averagePercent: s?.avg == null ? null : Math.round(s.avg * 100),
      opensAt: e.opensAt ?? null,
      closesAt: e.closesAt ?? null,
      missingKey: e.type === "SHEET" ? missingKey(linesOf(e)).length : 0,
    };
  });
}

const pickLine = ({ kind, correct, marks }: SheetQuestion) => ({ kind, correct, marks });

export type EditableQuestion = {
  questionText: string;
  questionImageR2Key: string | null;
  options: string[];
  kind: SheetKind;
  correct: number[];
  marks: number;
  explanation: string;
};

export type EditableExam = {
  id: string;
  title: string;
  instructions: string;
  type: ExamType;
  visibility: ExamVisibility;
  batchIds: string[];
  students: StudentHit[];
  month: string;
  durationMinutes: number;
  totalMarks: number | null;
  paperKey: string;
  paperFileName: string;
  questions: EditableQuestion[];
  /** datetime-local values, Colombo time. */
  opensAt: string;
  closesAt: string;
  sheet: SheetQuestion[];
  sections: SheetSection[];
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
    visibility: e.visibility as ExamVisibility,
    batchIds: batchIdsOf(e),
    students: e.studentIds?.length ? await studentHits({ ids: e.studentIds.map(String), limit: MAX_EXAM_STUDENTS }) : [],
    month: e.month ?? "",
    durationMinutes: e.durationMinutes,
    totalMarks: e.totalMarks ?? null,
    paperKey: e.paperR2Key ?? "",
    paperFileName: e.paperFileName ?? "",
    questions: e.questions.map((q) => ({
      questionText: q.questionText,
      questionImageR2Key: q.questionImageR2Key ?? null,
      options: [...q.options],
      ...pickLine(questionLine(q)),
      explanation: q.explanation ?? "",
    })),
    opensAt: toDateTimeInput(e.opensAt),
    closesAt: toDateTimeInput(e.closesAt),
    sheet: e.type === "SHEET" ? linesOf(e) : [],
    sections: sectionsOf(e),
    isPublished: e.isPublished ?? false,
    attempts,
  };
}
