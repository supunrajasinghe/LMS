import "server-only";
import { Types } from "mongoose";
import { getDb } from "@/lib/db/mongo";
import { connectDb } from "@/lib/db/mongoose";
import { Batch } from "@/models/Batch";
import { Exam } from "@/models/Exam";
import { Payment, type PaymentMethod } from "@/models/Payment";
import { StudentCard, type CardStatus } from "@/models/StudentCard";
import { Submission } from "@/models/Submission";
import { listStudentPayments, type PaymentRow } from "@/lib/cards/queries";
import type { ExamType } from "@/lib/exams/constants";
import { closeExpiredAttempts } from "@/lib/exams/attempts";
import type { StudentRow } from "./queries";

export type ProfileCard = {
  id: string;
  batchId: string;
  batchTitle: string;
  month: string;
  status: CardStatus;
  method: PaymentMethod | null;
  /** The payment behind it is COMPLETED and not refunded, so the card may be restored. */
  paymentGood: boolean;
  revokeNote: string | null;
};

export type ProfileResult = {
  submissionId: string;
  examId: string;
  examTitle: string;
  type: ExamType;
  status: "IN_PROGRESS" | "SUBMITTED" | "GRADED";
  score: number | null;
  totalMarks: number | null;
  at: Date;
};

export type StudentProfile = {
  student: StudentRow;
  cards: ProfileCard[];
  payments: PaymentRow[];
  results: ProfileResult[];
  paidTotal: number;
};

/** Everything the teacher sees on /admin/students/[id]; null for an unknown or non-student id. */
export async function getStudentProfile(id: string): Promise<StudentProfile | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  const _id = new Types.ObjectId(id);
  const u = await getDb().collection("auth_user").findOne({ _id, role: "STUDENT" });
  if (!u) return null;
  await connectDb();
  await closeExpiredAttempts({ studentId: _id });

  const [cards, payments, subs, batches] = await Promise.all([
    StudentCard.find({ studentId: _id }).sort({ month: -1 }).lean(),
    listStudentPayments(id),
    Submission.find({ studentId: _id }).sort({ updatedAt: -1 }).limit(100).lean(),
    Batch.find({}, { title: 1 }).lean(),
  ]);
  const titles = new Map(batches.map((b) => [String(b._id), b.title]));
  const payIds = cards.map((c) => c.paymentId).filter(Boolean);
  const pays = await Payment.find({ _id: { $in: payIds } }, { method: 1, status: 1, refundedAt: 1 }).lean();
  const payById = new Map(pays.map((p) => [String(p._id), p]));
  const exams = await Exam.find({ _id: { $in: subs.map((s) => s.examId) } }, { title: 1, type: 1 }).lean();
  const examById = new Map(exams.map((e) => [String(e._id), e]));

  const completed = await Payment.aggregate<{ total: number }>([
    { $match: { studentId: _id, status: "COMPLETED", refundedAt: null } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);

  return {
    student: {
      id,
      name: u.name,
      studentCode: u.studentCode ?? null,
      phoneNumber: u.phoneNumber ?? null,
      email: u.email,
      school: u.school ?? null,
      district: u.district ?? null,
      examYear: u.examYear ?? null,
      createdAt: u.createdAt,
    },
    cards: cards.map((c) => {
      const p = c.paymentId ? payById.get(String(c.paymentId)) : undefined;
      return {
        id: String(c._id),
        batchId: String(c.batchId),
        batchTitle: titles.get(String(c.batchId)) ?? "Deleted batch",
        month: c.month,
        status: c.status as CardStatus,
        method: (p?.method as PaymentMethod) ?? null,
        paymentGood: Boolean(p && p.status === "COMPLETED" && !p.refundedAt),
        revokeNote: c.revokeNote ?? null,
      };
    }),
    payments,
    results: subs.map((s) => {
      const e = examById.get(String(s.examId));
      return {
        submissionId: String(s._id),
        examId: String(s.examId),
        examTitle: e?.title ?? "Deleted exam",
        type: (e?.type ?? "MCQ") as ExamType,
        status: s.status as ProfileResult["status"],
        score: s.score ?? null,
        totalMarks: s.totalMarks ?? null,
        at: s.submittedAt ?? s.startedAt ?? s.createdAt,
      };
    }),
    paidTotal: completed[0]?.total ?? 0,
  };
}
