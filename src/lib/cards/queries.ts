import "server-only";
import { Types } from "mongoose";
import { getDb } from "@/lib/db/mongo";
import { connectDb } from "@/lib/db/mongoose";
import { addMonths, monthRange } from "@/lib/months";
import { Batch } from "@/models/Batch";
import { Payment, type PaymentMethod, type PaymentStatus } from "@/models/Payment";
import { StudentCard, type CardStatus } from "@/models/StudentCard";
import { TO_MARK } from "@/lib/exams/constants";
import { Submission } from "@/models/Submission";

export type PaymentRow = {
  id: string;
  batchId: string;
  batchTitle: string;
  month: string;
  /** Every month a grouped payment covers (D-29); just `[month]` otherwise. */
  months: string[];
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  hasSlip: boolean;
  rejectionReason: string | null;
  notes: string | null;
  createdAt: Date;
  verifiedAt: Date | null;
  refundedAt: Date | null;
  refundNote: string | null;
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
  groupId?: Types.ObjectId | null;
  amount: number;
  method: string;
  status: string;
  slipR2Key?: string | null;
  rejectionReason?: string | null;
  notes?: string | null;
  createdAt: Date;
  verifiedAt?: Date | null;
  refundedAt?: Date | null;
  refundNote?: string | null;
};

function toRow(p: PaymentLean, titles: Map<string, string>): PaymentRow {
  return {
    id: String(p._id),
    batchId: String(p.batchId),
    batchTitle: titles.get(String(p.batchId)) ?? "Deleted batch",
    month: p.month,
    months: [p.month],
    amount: p.amount,
    method: p.method as PaymentMethod,
    status: p.status as PaymentStatus,
    hasSlip: Boolean(p.slipR2Key),
    rejectionReason: p.rejectionReason ?? null,
    notes: p.notes ?? null,
    createdAt: p.createdAt,
    verifiedAt: p.verifiedAt ?? null,
    refundedAt: p.refundedAt ?? null,
    refundNote: p.refundNote ?? null,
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

/** PayHere checkouts that never completed are not payments; chargebacks stay visible. */
const HIDE_UNPAID_ONLINE = {
  $nor: [{ method: "PAYHERE" as const, status: { $ne: "COMPLETED" as const }, payhereStatus: { $ne: -3 } }],
};

/* ---------- student ---------- */

export async function listStudentPayments(studentId: string): Promise<PaymentRow[]> {
  await connectDb();
  const [payments, titles] = await Promise.all([
    Payment.find({ studentId: new Types.ObjectId(studentId), ...HIDE_UNPAID_ONLINE }).sort({ createdAt: -1 }).limit(100).lean<PaymentLean[]>(),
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

export async function cardStatus(studentId: string, batchId: string, month: string): Promise<CardStatus | null> {
  await connectDb();
  const card = await StudentCard.findOne({ studentId: new Types.ObjectId(studentId), batchId: new Types.ObjectId(batchId), month }, { status: 1 }).lean();
  return (card?.status as CardStatus | undefined) ?? null;
}

/* ---------- admin ---------- */

/** One row per slip: a multi-month slip (D-29) is one row with every month and the total. */
export async function listPendingSlips(): Promise<PaymentRow[]> {
  await connectDb();
  const [all, titles] = await Promise.all([
    Payment.find({ status: "PENDING", method: "BANK_SLIP" }).sort({ createdAt: 1, month: 1 }).limit(300).lean<PaymentLean[]>(),
    batchTitles(),
  ]);
  const firsts: PaymentLean[] = [];
  const rows = new Map<string, PaymentRow>();
  for (const p of all) {
    const key = p.groupId ? `g:${p.groupId}` : `p:${p._id}`;
    const row = rows.get(key);
    if (row) {
      row.months.push(p.month);
      row.amount += p.amount;
      continue;
    }
    if (rows.size >= 100) continue;
    rows.set(key, toRow(p, titles));
    firsts.push(p);
  }
  return attachStudents([...rows.values()], firsts);
}

export async function listRecentPayments(limit = 30): Promise<PaymentRow[]> {
  await connectDb();
  const [payments, titles] = await Promise.all([
    Payment.find({ status: { $ne: "PENDING" }, ...HIDE_UNPAID_ONLINE }).sort({ verifiedAt: -1, createdAt: -1 }).limit(limit).lean<PaymentLean[]>(),
    batchTitles(),
  ]);
  return attachStudents(payments.map((p) => toRow(p, titles)), payments);
}

export async function adminPaymentStats(month: string) {
  await connectDb();
  const { start, end } = monthRange(month);
  const [activeCards, pendingSlips, revenue, toMark] = await Promise.all([
    StudentCard.countDocuments({ month, status: "ACTIVE" }),
    // Slips, not months: a three-month slip is one thing to approve.
    Payment.aggregate<{ n: number }>([
      { $match: { status: "PENDING", method: "BANK_SLIP" } },
      { $group: { _id: { $ifNull: ["$groupId", "$_id"] } } },
      { $count: "n" },
    ]),
    Payment.aggregate<{ total: number }>([
      { $match: { status: "COMPLETED", refundedAt: null, verifiedAt: { $gte: start, $lt: end } } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    Submission.countDocuments(TO_MARK),
  ]);
  return { activeCards, pendingSlips: pendingSlips[0]?.n ?? 0, revenue: revenue[0]?.total ?? 0, toMark };
}

export type MonthRevenue = { month: string; total: number; byMethod: Record<PaymentMethod, number> };

/** Completed payments per Colombo month (by when they were completed), oldest first. */
export async function revenueByMonth(lastMonth: string, count = 6): Promise<MonthRevenue[]> {
  await connectDb();
  const months = Array.from({ length: count }, (_, i) => addMonths(lastMonth, i - count + 1));
  const { start } = monthRange(months[0]);
  const { end } = monthRange(lastMonth);
  const rows = await Payment.aggregate<{ _id: { month: string; method: PaymentMethod }; total: number }>([
    { $match: { status: "COMPLETED", refundedAt: null, verifiedAt: { $gte: start, $lt: end } } },
    {
      $group: {
        _id: { month: { $dateToString: { date: "$verifiedAt", format: "%Y-%m", timezone: "Asia/Colombo" } }, method: "$method" },
        total: { $sum: "$amount" },
      },
    },
  ]);
  return months.map((month) => {
    const byMethod: Record<PaymentMethod, number> = { BANK_SLIP: 0, CASH: 0, PAYHERE: 0 };
    for (const r of rows) if (r._id.month === month) byMethod[r._id.method] += r.total;
    return { month, total: byMethod.BANK_SLIP + byMethod.CASH + byMethod.PAYHERE, byMethod };
  });
}
