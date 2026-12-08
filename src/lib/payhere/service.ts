import "server-only";
import { randomBytes } from "node:crypto";
import mongoose, { Types } from "mongoose";
import { connectDb } from "@/lib/db/mongoose";
import { CardError, grantCard, oid } from "@/lib/cards/service";
import { isMonthKey, monthLabel } from "@/lib/months";
import { Batch } from "@/models/Batch";
import { Payment } from "@/models/Payment";
import { StudentCard } from "@/models/StudentCard";
import { payhereConfig } from "./config";
import { checkoutHash, formatAmount, verifyNotifySig, type NotifySignedFields } from "./hash";
import { PAYHERE_STATUS } from "./status";

/**
 * PayHere checkout and notify (plan 0001 D-19, D-20).
 *
 * Checkout only records a PENDING `PAYHERE` payment; the card is untouched
 * until PayHere's server-to-server notify says status_code 2. The notify is
 * the only thing that completes a PayHere payment: the browser's return to
 * our site proves nothing.
 */

export type CheckoutStudent = {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string | null;
  district?: string | null;
  school?: string | null;
};

export type CheckoutForm = { action: string; fields: Record<string, string> };

const newOrderId = () => `LMS-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`.toUpperCase();

function splitName(name: string): [string, string] {
  const parts = name.trim().split(/\s+/);
  const first = parts.shift() || "Student";
  return [first.slice(0, 50), (parts.join(" ") || first).slice(0, 50)];
}

export async function startCheckout(student: CheckoutStudent, batchIdRaw: string, month: string): Promise<CheckoutForm> {
  const cfg = payhereConfig();
  if (!cfg) throw new CardError("Online payment is not available right now.");
  if (!isMonthKey(month)) throw new CardError("Choose a month.");
  await connectDb();
  const studentId = oid(student.id);
  const batchId = oid(batchIdRaw);
  const batch = await Batch.findById(batchId).lean();
  if (!batch) throw new CardError("That batch does not exist.");
  if (!batch.isActive) throw new CardError("This batch is not taking payments.");
  if (batch.monthlyFee <= 0) throw new CardError("This batch has no fee to pay.");

  const key = { studentId, batchId, month };
  const card = await StudentCard.findOne(key).lean();
  if (card?.status === "ACTIVE") throw new CardError("You already have an active card for this month.");
  if (await Payment.exists({ ...key, method: "BANK_SLIP", status: "PENDING" })) {
    throw new CardError("A slip for this month is already waiting for approval.");
  }

  const orderId = newOrderId();
  await Payment.create({ ...key, amount: batch.monthlyFee, method: "PAYHERE", status: "PENDING", payhereOrderId: orderId });

  const [first, last] = splitName(student.name);
  const currency = "LKR";
  const fields: Record<string, string> = {
    merchant_id: cfg.merchantId,
    return_url: `${cfg.appUrl}/dashboard/payments/return?order=${encodeURIComponent(orderId)}`,
    cancel_url: `${cfg.appUrl}/dashboard/payments?cancelled=${encodeURIComponent(orderId)}`,
    notify_url: `${cfg.appUrl}/api/webhooks/payhere`,
    order_id: orderId,
    items: `${batch.title} — ${monthLabel(month)}`.slice(0, 100),
    currency,
    amount: formatAmount(batch.monthlyFee),
    first_name: first,
    last_name: last,
    // Phone-only students have a placeholder address (D-5); PayHere only needs a well-formed one.
    email: student.email,
    phone: student.phoneNumber || "0000000000",
    address: (student.school || student.district || "Sri Lanka").slice(0, 100),
    city: (student.district || "Colombo").slice(0, 50),
    country: "Sri Lanka",
    custom_1: String(studentId),
    hash: checkoutHash({ merchantId: cfg.merchantId, orderId, amount: batch.monthlyFee, currency, merchantSecret: cfg.merchantSecret }),
  };
  return { action: cfg.checkoutUrl, fields };
}

/* ---------- notify ---------- */

export type NotifyResult = { httpStatus: 200 | 400 | 404; outcome: string };

const STRING_FIELDS = ["merchant_id", "order_id", "payhere_amount", "payhere_currency", "status_code", "md5sig"] as const;

export async function handleNotify(raw: Record<string, string>): Promise<NotifyResult> {
  const cfg = payhereConfig();
  if (!cfg) return { httpStatus: 404, outcome: "disabled" };
  if (STRING_FIELDS.some((k) => typeof raw[k] !== "string" || raw[k] === "")) return { httpStatus: 400, outcome: "missing-fields" };
  const f = raw as unknown as NotifySignedFields & { payment_id?: string };
  if (!verifyNotifySig(f, cfg.merchantId, cfg.merchantSecret)) {
    console.warn("[payhere] bad signature for order", f.order_id.slice(0, 40));
    return { httpStatus: 400, outcome: "bad-signature" };
  }
  const code = Number(f.status_code);
  if (!Number.isInteger(code)) return { httpStatus: 400, outcome: "bad-status" };

  await connectDb();
  const payment = await Payment.findOne({ payhereOrderId: f.order_id, method: "PAYHERE" }).lean();
  if (!payment) {
    console.warn("[payhere] notify for unknown order", f.order_id.slice(0, 40));
    return { httpStatus: 400, outcome: "unknown-order" };
  }
  // The signature covers the amount, but we also check it is OUR price for this order.
  if (f.payhere_currency !== "LKR" || f.payhere_amount !== formatAmount(payment.amount)) {
    console.error("[payhere] amount mismatch", { order: f.order_id, got: `${f.payhere_amount} ${f.payhere_currency}`, want: payment.amount });
    return { httpStatus: 400, outcome: "amount-mismatch" };
  }
  const payherePaymentId = typeof f.payment_id === "string" ? f.payment_id.slice(0, 40) : undefined;

  if (code === PAYHERE_STATUS.SUCCESS) return complete(payment._id, payherePaymentId);
  if (code === PAYHERE_STATUS.CHARGEDBACK) return chargeback(payment._id, payherePaymentId);
  if (code === PAYHERE_STATUS.CANCELLED || code === PAYHERE_STATUS.FAILED) {
    // Never overwrite a payment that already completed.
    await Payment.updateOne(
      { _id: payment._id, status: "PENDING" },
      { $set: { status: "REJECTED", payhereStatus: code, payherePaymentId, rejectionReason: code === -1 ? "Online payment cancelled." : "Online payment failed." } },
    );
    return { httpStatus: 200, outcome: "not-paid" };
  }
  await Payment.updateOne({ _id: payment._id, status: "PENDING" }, { $set: { payhereStatus: code, payherePaymentId } });
  return { httpStatus: 200, outcome: "pending" };
}

async function complete(paymentId: Types.ObjectId, payherePaymentId?: string): Promise<NotifyResult> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async (s) => {
      const now = new Date();
      // A failed/cancelled notify can be followed by success on retry, so REJECTED may complete too.
      const payment = await Payment.findOneAndUpdate(
        { _id: paymentId, status: { $ne: "COMPLETED" } },
        { $set: { status: "COMPLETED", payhereStatus: 2, payherePaymentId, verifiedAt: now }, $unset: { rejectionReason: 1 } },
        { new: true, session: s },
      );
      if (!payment) return { httpStatus: 200, outcome: "already-completed" } as const;
      const key = { studentId: payment.studentId, batchId: payment.batchId, month: payment.month };
      const card = await StudentCard.findOne(key).session(s).lean();
      if (card?.status === "ACTIVE") {
        // Paid twice (cash or another checkout got there first): keep the first, flag for a refund.
        await Payment.updateOne({ _id: payment._id }, { $set: { notes: "Paid twice for this month — refund this payment." } }, { session: s });
        return { httpStatus: 200, outcome: "duplicate" } as const;
      }
      // A slip still waiting for the same month is no longer needed.
      await Payment.updateMany(
        { ...key, method: "BANK_SLIP", status: "PENDING" },
        { $set: { status: "REJECTED", verifiedAt: now, rejectionReason: "Paid online instead." } },
        { session: s },
      );
      await grantCard(s, { ...key, paymentId: payment._id });
      return { httpStatus: 200, outcome: "completed" } as const;
    });
  } finally {
    await session.endSession();
  }
}

async function chargeback(paymentId: Types.ObjectId, payherePaymentId?: string): Promise<NotifyResult> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async (s) => {
      const payment = await Payment.findOneAndUpdate(
        { _id: paymentId },
        { $set: { status: "REJECTED", payhereStatus: -3, payherePaymentId, rejectionReason: "Charged back by the bank." } },
        { new: true, session: s },
      );
      if (!payment) return { httpStatus: 200, outcome: "gone" } as const;
      // Only the card this payment paid for is revoked.
      await StudentCard.updateOne(
        { studentId: payment.studentId, batchId: payment.batchId, month: payment.month, paymentId: payment._id, status: "ACTIVE" },
        { $set: { status: "EXPIRED" } },
        { session: s },
      );
      return { httpStatus: 200, outcome: "charged-back" } as const;
    });
  } finally {
    await session.endSession();
  }
}

/** For the return page: the student's own order. */
export async function findOwnOrder(studentId: string, orderId: string) {
  if (!/^[A-Z0-9-]{6,40}$/.test(orderId)) return null;
  await connectDb();
  const p = await Payment.findOne({ payhereOrderId: orderId, studentId: new Types.ObjectId(studentId), method: "PAYHERE" }).lean();
  if (!p) return null;
  const batch = await Batch.findById(p.batchId, { title: 1 }).lean();
  return {
    status: p.status as "PENDING" | "COMPLETED" | "REJECTED",
    payhereStatus: p.payhereStatus ?? null,
    amount: p.amount,
    month: p.month,
    batchId: String(p.batchId),
    batchTitle: batch?.title ?? "Deleted batch",
    duplicate: Boolean(p.notes?.startsWith("Paid twice")),
  };
}
