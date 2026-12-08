import "server-only";
import mongoose, { Types, type ClientSession } from "mongoose";
import { connectDb } from "@/lib/db/mongoose";
import { isMonthKey } from "@/lib/months";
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

export async function hasActiveCard(studentId: string, batchId: string, month: string): Promise<boolean> {
  if (!Types.ObjectId.isValid(batchId) || !isMonthKey(month)) return false;
  await connectDb();
  return Boolean(
    await StudentCard.exists({ studentId: oid(studentId), batchId: oid(batchId), month, status: "ACTIVE" }),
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

/* ---------- student: bank slip ---------- */

export async function submitSlipPayment(input: {
  studentId: string;
  batchId: string;
  month: string;
  slipKey: string;
}) {
  if (!isMonthKey(input.month)) throw new CardError("Choose a month.");
  const studentId = oid(input.studentId);
  const batchId = oid(input.batchId);
  return inTransaction(async (s) => {
    const batch = await loadBatch(batchId, s);
    if (!batch.isActive) throw new CardError("This batch is not taking payments.");
    const key = { studentId, batchId, month: input.month };
    const card = await StudentCard.findOne(key).session(s).lean();
    if (card?.status === "ACTIVE") throw new CardError("You already have an active card for this month.");
    if (await Payment.exists({ ...key, method: "BANK_SLIP", status: "PENDING" }).session(s)) {
      throw new CardError("A slip for this month is already waiting for approval.");
    }
    const [payment] = await Payment.create(
      [{ ...key, amount: batch.monthlyFee, method: "BANK_SLIP", status: "PENDING", slipR2Key: input.slipKey }],
      { session: s },
    );
    await StudentCard.updateOne(key, { $set: { status: "PENDING", paymentId: payment._id } }, { upsert: true, session: s });
    return String(payment._id);
  });
}

/* ---------- admin: approve / reject ---------- */

export async function approvePayment(paymentId: string, adminId: string) {
  return inTransaction(async (s) => {
    const payment = await Payment.findOneAndUpdate(
      { _id: oid(paymentId), method: "BANK_SLIP", status: "PENDING" },
      { $set: { status: "COMPLETED", verifiedBy: oid(adminId), verifiedAt: new Date() } },
      { new: true, session: s },
    );
    if (!payment) throw new CardError("This slip was already handled.");
    await grantCard(s, { studentId: payment.studentId, batchId: payment.batchId, month: payment.month, paymentId: payment._id });
    return paidSummary(s, [payment]);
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
    const payment = await Payment.findOneAndUpdate(
      { _id: oid(paymentId), method: "BANK_SLIP", status: "PENDING" },
      { $set: { status: "REJECTED", verifiedBy: oid(adminId), verifiedAt: new Date(), rejectionReason: why } },
      { new: true, session: s },
    );
    if (!payment) throw new CardError("This slip was already handled.");
    // The waiting card goes away; the student can upload a new slip.
    await StudentCard.deleteOne(
      { studentId: payment.studentId, batchId: payment.batchId, month: payment.month, status: "PENDING", paymentId: payment._id },
      { session: s },
    );
    return { ...(await paidSummary(s, [payment])), reason: why };
  });
}

/* ---------- admin: cash ---------- */

export async function markCashPayment(input: {
  studentId: string;
  batchId: string;
  month: string;
  adminId: string;
  notes?: string;
}) {
  if (!isMonthKey(input.month)) throw new CardError("Choose a month.");
  const studentId = oid(input.studentId);
  const batchId = oid(input.batchId);
  const adminId = oid(input.adminId);
  return inTransaction(async (s) => {
    const batch = await loadBatch(batchId, s);
    const key = { studentId, batchId, month: input.month };
    const card = await StudentCard.findOne(key).session(s).lean();
    if (card?.status === "ACTIVE") throw new CardError("This student's card for that month is already active.");
    const now = new Date();
    // A slip still waiting for the same month is superseded by the cash payment.
    await Payment.updateMany(
      { ...key, method: "BANK_SLIP", status: "PENDING" },
      { $set: { status: "REJECTED", verifiedBy: adminId, verifiedAt: now, rejectionReason: "Paid in cash at the class instead." } },
      { session: s },
    );
    const [payment] = await Payment.create(
      [{
        ...key,
        amount: batch.monthlyFee,
        method: "CASH" satisfies PaymentMethod,
        status: "COMPLETED",
        verifiedBy: adminId,
        verifiedAt: now,
        notes: input.notes?.trim().slice(0, 500) || undefined,
      }],
      { session: s },
    );
    await grantCard(s, { studentId, batchId, month: input.month, paymentId: payment._id });
    return { paymentId: String(payment._id), ...(await paidSummary(s, [payment])) };
  });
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
      { new: true, session: s },
    );
    if (!payment) throw new CardError("Only a paid, not yet refunded payment can be refunded.");
    await StudentCard.updateOne(
      { studentId: payment.studentId, batchId: payment.batchId, month: payment.month, paymentId: payment._id, status: "ACTIVE" },
      { $set: { status: "EXPIRED", revokedAt: now, revokedBy: oid(adminId), revokeNote: `Refunded: ${why}` } },
      { session: s },
    );
  });
}
