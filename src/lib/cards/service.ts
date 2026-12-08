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
  });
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
    return String(payment._id);
  });
}
