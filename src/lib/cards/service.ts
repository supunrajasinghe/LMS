import "server-only";
import mongoose, { Types, type ClientSession } from "mongoose";
import { connectDb } from "@/lib/db/mongoose";
import { isMonthKey, MAX_MONTHS_PER_PAYMENT, monthLabel, monthSpan } from "@/lib/months";
import { Batch } from "@/models/Batch";
import { Payment, type PaymentMethod } from "@/models/Payment";
import { StudentCard } from "@/models/StudentCard";

/**
 * Monthly cards and payments. Every way of paying (slip approval, cash,
 * PayHere in Phase 4) ends in grantCard(), inside one transaction with the
 * payment change, so a card is never ACTIVE without a COMPLETED payment.
 */
export class CardError extends Error {}

export function oid(id: string | Types.ObjectId): Types.ObjectId {
  if (id instanceof Types.ObjectId) return id;
  if (!Types.ObjectId.isValid(id)) throw new CardError("Not found.");
  return new Types.ObjectId(id);
}

async function inTransaction<T>(fn: (s: ClientSession) => Promise<T>): Promise<T> {
  await connectDb();
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(fn);
  } finally {
    await session.endSession();
  }
}

async function loadBatch(batchId: Types.ObjectId, s?: ClientSession) {
  const batch = await Batch.findById(batchId).session(s ?? null).lean();
  if (!batch) throw new CardError("That batch does not exist.");
  return batch;
}

/** An ACTIVE card for that month in the batch, or in any of several. */
export async function hasActiveCard(studentId: string, batchId: string | string[], month: string): Promise<boolean> {
  const batchIds = [batchId].flat();
  if (!batchIds.length || !batchIds.every((id) => Types.ObjectId.isValid(id)) || !isMonthKey(month)) return false;
  await connectDb();
  return Boolean(
    await StudentCard.exists({ studentId: oid(studentId), batchId: { $in: batchIds.map(oid) }, month, status: "ACTIVE" }),
  );
}

/** The single place a card becomes ACTIVE. Call inside a transaction. */
export async function grantCard(
  s: ClientSession,
  input: { studentId: Types.ObjectId; batchId: Types.ObjectId; month: string; paymentId: Types.ObjectId },
) {
  await StudentCard.updateOne(
    { studentId: input.studentId, batchId: input.batchId, month: input.month },
    { $set: { status: "ACTIVE", paymentId: input.paymentId, activatedAt: new Date() } },
    { upsert: true, session: s },
  );
}

/* ---------- months a payment covers (D-29) ---------- */

/** The months a new payment would cover: valid, and every one still free. */
async function freeMonths(
  s: ClientSession,
  key: { studentId: Types.ObjectId; batchId: Types.ObjectId },
  startMonth: string,
  count: number,
  who: "student" | "admin",
): Promise<string[]> {
  if (!isMonthKey(startMonth)) throw new CardError("Choose a month.");
  if (!Number.isInteger(count) || count < 1 || count > MAX_MONTHS_PER_PAYMENT) {
    throw new CardError(`Choose 1 to ${MAX_MONTHS_PER_PAYMENT} months.`);
  }
  const months = monthSpan(startMonth, count);
  const active = await StudentCard.find({ ...key, month: { $in: months }, status: "ACTIVE" }, { month: 1 }).session(s).lean();
  if (active.length) {
    const list = active.map((c) => monthLabel(c.month)).sort().join(", ");
    throw new CardError(who === "student" ? `You already have an active card for ${list}.` : `This student's card for ${list} is already active.`);
  }
  return months;
}

/** Payment documents for each month: same fields, one groupId when there are several. */
function perMonth<T extends object>(months: string[], fields: T): (T & { month: string; groupId?: Types.ObjectId })[] {
  const groupId = months.length > 1 ? new Types.ObjectId() : undefined;
  return months.map((month) => ({ ...fields, month, ...(groupId ? { groupId } : {}) }));
}

/** A payment in `state` and, for a multi-month payment, the rest of its group in the same state. */
async function withGroup(s: ClientSession, paymentId: string, state: { method: PaymentMethod; status: "PENDING" | "COMPLETED" }) {
  const first = await Payment.findOne({ _id: oid(paymentId), ...state }).session(s).lean();
  if (!first) return [];
  if (!first.groupId) return [first];
  return Payment.find({ groupId: first.groupId, ...state }).sort({ month: 1 }).session(s).lean();
}

/* ---------- student: bank slip ---------- */

export async function submitSlipPayment(input: {
  studentId: string;
  batchId: string;
  month: string;
  /** Consecutive months from `month` (D-29). */
  count?: number;
  slipKey: string;
}) {
  const studentId = oid(input.studentId);
  const batchId = oid(input.batchId);
  return inTransaction(async (s) => {
    const batch = await loadBatch(batchId, s);
    if (!batch.isActive) throw new CardError("This batch is not taking payments.");
    const key = { studentId, batchId };
    const months = await freeMonths(s, key, input.month, input.count ?? 1, "student");
    const waiting = await Payment.find({ ...key, month: { $in: months }, method: "BANK_SLIP", status: "PENDING" }, { month: 1 }).session(s).lean();
    if (waiting.length) {
      throw new CardError(`A slip for ${waiting.map((p) => monthLabel(p.month)).sort().join(", ")} is already waiting for approval.`);
    }
    const payments = await Payment.create(
      perMonth(months, { ...key, amount: batch.monthlyFee, method: "BANK_SLIP" as const, status: "PENDING" as const, slipR2Key: input.slipKey }),
      { session: s, ordered: true },
    );
    for (const p of payments) {
      await StudentCard.updateOne({ ...key, month: p.month }, { $set: { status: "PENDING", paymentId: p._id } }, { upsert: true, session: s });
    }
    return String(payments[0]._id);
  });
}

/* ---------- admin: approve / reject (a slip group as a whole) ---------- */

export async function approvePayment(paymentId: string, adminId: string) {
  return inTransaction(async (s) => {
    const group = await withGroup(s, paymentId, { method: "BANK_SLIP", status: "PENDING" });
    if (!group.length) throw new CardError("This slip was already handled.");
    const now = new Date();
    await Payment.updateMany(
      { _id: { $in: group.map((p) => p._id) }, status: "PENDING" },
      { $set: { status: "COMPLETED", verifiedBy: oid(adminId), verifiedAt: now } },
      { session: s },
    );
    for (const p of group) {
      await grantCard(s, { studentId: p.studentId, batchId: p.batchId, month: p.month, paymentId: p._id });
    }
    return paidSummary(s, group);
  });
}

/** Who paid, for what: what a notice SMS needs. */
export type PaidSummary = { studentId: string; batchTitle: string; months: string[]; amount: number };

async function paidSummary(
  s: ClientSession,
  payments: { studentId: Types.ObjectId; batchId: Types.ObjectId; month: string; amount: number }[],
): Promise<PaidSummary> {
  const batch = await Batch.findById(payments[0].batchId, { title: 1 }).session(s).lean();
  return {
    studentId: String(payments[0].studentId),
    batchTitle: batch?.title ?? "your class",
    months: payments.map((p) => p.month).sort(),
    amount: payments.reduce((n, p) => n + p.amount, 0),
  };
}

export async function rejectPayment(paymentId: string, adminId: string, reason: string) {
  const why = reason.trim().slice(0, 300);
  if (why.length < 3) throw new CardError("Give the student a reason.");
  return inTransaction(async (s) => {
    const group = await withGroup(s, paymentId, { method: "BANK_SLIP", status: "PENDING" });
    if (!group.length) throw new CardError("This slip was already handled.");
    await Payment.updateMany(
      { _id: { $in: group.map((p) => p._id) }, status: "PENDING" },
      { $set: { status: "REJECTED", verifiedBy: oid(adminId), verifiedAt: new Date(), rejectionReason: why } },
      { session: s },
    );
    // The waiting cards go away; the student can upload a new slip.
    await StudentCard.deleteMany({ status: "PENDING", paymentId: { $in: group.map((p) => p._id) } }, { session: s });
    return { ...(await paidSummary(s, group)), reason: why };
  });
}

/* ---------- admin: cash ---------- */

export async function markCashPayment(input: {
  studentId: string;
  batchId: string;
  month: string;
  count?: number;
  adminId: string;
  notes?: string;
}) {
  const studentId = oid(input.studentId);
  const batchId = oid(input.batchId);
  const adminId = oid(input.adminId);
  return inTransaction(async (s) => {
    const batch = await loadBatch(batchId, s);
    const key = { studentId, batchId };
    const months = await freeMonths(s, key, input.month, input.count ?? 1, "admin");
    const now = new Date();
    // Slips still waiting for any of these months are superseded by the cash payment.
    await supersedeSlips(s, key, months, now, "Paid in cash at the class instead.", adminId);
    const payments = await Payment.create(
      perMonth(months, {
        ...key,
        amount: batch.monthlyFee,
        method: "CASH" satisfies PaymentMethod,
        status: "COMPLETED" as const,
        verifiedBy: adminId,
        verifiedAt: now,
        notes: input.notes?.trim().slice(0, 500) || undefined,
      }),
      { session: s, ordered: true },
    );
    for (const p of payments) await grantCard(s, { studentId, batchId, month: p.month, paymentId: p._id });
    return { paymentId: String(payments[0]._id), ...(await paidSummary(s, payments)) };
  });
}

/**
 * Rejects slips waiting for any of `months`, with every other month of their
 * groups too (a slip is approved or rejected whole), and drops their PENDING cards.
 */
export async function supersedeSlips(
  s: ClientSession,
  key: { studentId: Types.ObjectId; batchId: Types.ObjectId },
  months: string[],
  now: Date,
  reason: string,
  adminId?: Types.ObjectId,
) {
  const hit = await Payment.find({ ...key, month: { $in: months }, method: "BANK_SLIP", status: "PENDING" }, { _id: 1, groupId: 1 }).session(s).lean();
  if (!hit.length) return;
  const groupIds = hit.flatMap((p) => (p.groupId ? [p.groupId] : []));
  const ids = (
    await Payment.find({ status: "PENDING", method: "BANK_SLIP", $or: [{ _id: { $in: hit.map((p) => p._id) } }, { groupId: { $in: groupIds } }] }, { _id: 1 })
      .session(s)
      .lean()
  ).map((p) => p._id);
  await Payment.updateMany(
    { _id: { $in: ids } },
    { $set: { status: "REJECTED", verifiedAt: now, rejectionReason: reason, ...(adminId ? { verifiedBy: adminId } : {}) } },
    { session: s },
  );
  await StudentCard.deleteMany({ status: "PENDING", paymentId: { $in: ids } }, { session: s });
}

/* ---------- admin: revoke / restore / refund (D-22) ---------- */

function cleanNote(note: string): string {
  const n = note.trim().slice(0, 300);
  if (n.length < 3) throw new CardError("Write a short reason.");
  return n;
}

/** ACTIVE → EXPIRED. The payment is untouched; restoreCard() undoes it. */
export async function revokeCard(cardId: string, adminId: string, note: string) {
  const why = cleanNote(note);
  await connectDb();
  const res = await StudentCard.updateOne(
    { _id: oid(cardId), status: "ACTIVE" },
    { $set: { status: "EXPIRED", revokedAt: new Date(), revokedBy: oid(adminId), revokeNote: why } },
  );
  if (res.matchedCount === 0) throw new CardError("This card is not active any more.");
}

/** EXPIRED → ACTIVE, only while the payment behind it is still COMPLETED and not refunded. */
export async function restoreCard(cardId: string) {
  return inTransaction(async (s) => {
    const card = await StudentCard.findOne({ _id: oid(cardId), status: "EXPIRED" }).session(s).lean();
    if (!card) throw new CardError("Only a revoked card can be restored.");
    const paid = card.paymentId
      ? await Payment.exists({ _id: card.paymentId, status: "COMPLETED", refundedAt: null }).session(s)
      : null;
    if (!paid) throw new CardError("The payment for this card was refunded or charged back. Take a new payment instead.");
    await StudentCard.updateOne(
      { _id: card._id },
      { $set: { status: "ACTIVE" }, $unset: { revokedAt: 1, revokedBy: 1, revokeNote: 1 } },
      { session: s },
    );
  });
}

/**
 * Records money given back (cash or through PayHere's dashboard). The payment
 * stays COMPLETED for the record, leaves revenue, and the card it paid for is revoked.
 */
export async function refundPayment(paymentId: string, adminId: string, note: string) {
  const why = cleanNote(note);
  return inTransaction(async (s) => {
    const now = new Date();
    const payment = await Payment.findOneAndUpdate(
      { _id: oid(paymentId), status: "COMPLETED", refundedAt: null },
      { $set: { refundedAt: now, refundedBy: oid(adminId), refundNote: why } },
      { returnDocument: "after", session: s },
    );
    if (!payment) throw new CardError("Only a paid, not yet refunded payment can be refunded.");
    await StudentCard.updateOne(
      { studentId: payment.studentId, batchId: payment.batchId, month: payment.month, paymentId: payment._id, status: "ACTIVE" },
      { $set: { status: "EXPIRED", revokedAt: now, revokedBy: oid(adminId), revokeNote: `Refunded: ${why}` } },
      { session: s },
    );
  });
}
