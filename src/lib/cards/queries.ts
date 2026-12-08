import "server-only";
import { Types } from "mongoose";
import { getDb } from "@/lib/db/mongo";
import { connectDb } from "@/lib/db/mongoose";
import { monthRange } from "@/lib/months";
import { Batch } from "@/models/Batch";
import { Payment, type PaymentMethod, type PaymentStatus } from "@/models/Payment";
import { StudentCard, type CardStatus } from "@/models/StudentCard";
import { Submission } from "@/models/Submission";

export type PaymentRow = {
  id: string;
  batchId: string;
  batchTitle: string;
  month: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  hasSlip: boolean;
  rejectionReason: string | null;
  notes: string | null;
  createdAt: Date;
  verifiedAt: Date | null;
  student?: { id: string; name: string; studentCode: string | null; phoneNumber: string | null };
};

async function batchTitles(): Promise<Map<string, string>> {
  const batches = await Batch.find({}, { title: 1 }).lean();
  return new Map(batches.map((b) => [String(b._id), b.title]));
}

type PaymentLean = {
  _id: Types.ObjectId;
  studentId: Types.ObjectId;
  batchId: Types.ObjectId;
  month: string;
  amount: number;
  method: string;
  status: string;
  slipR2Key?: string | null;
  rejectionReason?: string | null;
  notes?: string | null;
  createdAt: Date;
  verifiedAt?: Date | null;
};

function toRow(p: PaymentLean, titles: Map<string, string>): PaymentRow {
  return {
    id: String(p._id),
    batchId: String(p.batchId),
    batchTitle: titles.get(String(p.batchId)) ?? "Deleted batch",
    month: p.month,
    amount: p.amount,
    method: p.method as PaymentMethod,
    status: p.status as PaymentStatus,
    hasSlip: Boolean(p.slipR2Key),
    rejectionReason: p.rejectionReason ?? null,
    notes: p.notes ?? null,
    createdAt: p.createdAt,
    verifiedAt: p.verifiedAt ?? null,
  };
}

async function attachStudents(rows: PaymentRow[], payments: PaymentLean[]): Promise<PaymentRow[]> {
  const ids = [...new Set(payments.map((p) => String(p.studentId)))].map((id) => new Types.ObjectId(id));
  const users = await getDb()
    .collection<{ _id: Types.ObjectId; name: string; studentCode?: string; phoneNumber?: string }>("auth_user")
    .find({ _id: { $in: ids } }, { projection: { name: 1, studentCode: 1, phoneNumber: 1 } })
    .toArray();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return rows.map((r, i) => {
    const u = byId.get(String(payments[i].studentId));
    return {
      ...r,
      student: {
        id: String(payments[i].studentId),
        name: u?.name ?? "Deleted student",
        studentCode: u?.studentCode ?? null,
        phoneNumber: u?.phoneNumber ?? null,
      },
    };
  });
}

/* ---------- student ---------- */

export async function listStudentPayments(studentId: string): Promise<PaymentRow[]> {
  await connectDb();
  const [payments, titles] = await Promise.all([
    Payment.find({ studentId: new Types.ObjectId(studentId) }).sort({ createdAt: -1 }).limit(100).lean<PaymentLean[]>(),
    batchTitles(),
  ]);
  return payments.map((p) => toRow(p, titles));
}

export type CardRow = { batchId: string; month: string; status: CardStatus };

export async function listStudentCards(studentId: string): Promise<CardRow[]> {
  await connectDb();
  const cards = await StudentCard.find({ studentId: new Types.ObjectId(studentId) }).lean();
  return cards.map((c) => ({ batchId: String(c.batchId), month: c.month, status: c.status as CardStatus }));
}

/* ---------- admin ---------- */

export async function listPendingSlips(): Promise<PaymentRow[]> {
  await connectDb();
  const [payments, titles] = await Promise.all([
    Payment.find({ status: "PENDING", method: "BANK_SLIP" }).sort({ createdAt: 1 }).limit(100).lean<PaymentLean[]>(),
    batchTitles(),
  ]);
  return attachStudents(payments.map((p) => toRow(p, titles)), payments);
}

export async function listRecentPayments(limit = 30): Promise<PaymentRow[]> {
  await connectDb();
  const [payments, titles] = await Promise.all([
    Payment.find({ status: { $ne: "PENDING" } }).sort({ verifiedAt: -1, createdAt: -1 }).limit(limit).lean<PaymentLean[]>(),
    batchTitles(),
  ]);
  return attachStudents(payments.map((p) => toRow(p, titles)), payments);
}

export async function adminPaymentStats(month: string) {
  await connectDb();
  const { start, end } = monthRange(month);
  const [activeCards, pendingSlips, revenue, toMark] = await Promise.all([
    StudentCard.countDocuments({ month, status: "ACTIVE" }),
    Payment.countDocuments({ status: "PENDING", method: "BANK_SLIP" }),
    Payment.aggregate<{ total: number }>([
      { $match: { status: "COMPLETED", verifiedAt: { $gte: start, $lt: end } } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    Submission.countDocuments({ status: "SUBMITTED" }),
  ]);
  return { activeCards, pendingSlips, revenue: revenue[0]?.total ?? 0, toMark };
}
