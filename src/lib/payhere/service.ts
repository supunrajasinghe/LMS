import "server-only";
import { randomBytes } from "node:crypto";
import mongoose, { Types } from "mongoose";
import { connectDb } from "@/lib/db/mongoose";
import { CardError, grantCard, oid, supersedeSlips } from "@/lib/cards/service";
import { isMonthKey, MAX_MONTHS_PER_PAYMENT, monthLabel, monthSpan, monthsText } from "@/lib/months";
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

/**
 * One PayHere order for 1–6 consecutive months (D-29): a PENDING payment per
 * month, the first holding the order id, all sharing a groupId.
 */
export async function startCheckout(student: CheckoutStudent, batchIdRaw: string, month: string, count = 1): Promise<CheckoutForm> {
  const cfg = payhereConfig();
  if (!cfg) throw new CardError("Online payment is not available right now.");
  if (!isMonthKey(month)) throw new CardError("Choose a month.");
  if (!Number.isInteger(count) || count < 1 || count > MAX_MONTHS_PER_PAYMENT) throw new CardError(`Choose 1 to ${MAX_MONTHS_PER_PAYMENT} months.`);
  await connectDb();
  const studentId = oid(student.id);
  const batchId = oid(batchIdRaw);
  const batch = await Batch.findById(batchId).lean();
  if (!batch) throw new CardError("That batch does not exist.");
  if (!batch.isActive) throw new CardError("This batch is not taking payments.");
  if (batch.monthlyFee <= 0) throw new CardError("This batch has no fee to pay.");

  const key = { studentId, batchId };
  const months = monthSpan(month, count);
  const active = await StudentCard.find({ ...key, month: { $in: months }, status: "ACTIVE" }, { month: 1 }).lean();
  if (active.length) throw new CardError(`You already have an active card for ${active.map((c) => monthLabel(c.month)).sort().join(", ")}.`);
  const waiting = await Payment.find({ ...key, month: { $in: months }, method: "BANK_SLIP", status: "PENDING" }, { month: 1 }).lean();
  if (waiting.length) {
    throw new CardError(`A slip for ${waiting.map((p) => monthLabel(p.month)).sort().join(", ")} is already waiting for approval.`);
  }

  const orderId = newOrderId();
  const groupId = months.length > 1 ? new Types.ObjectId() : undefined;
  const total = batch.monthlyFee * months.length;
  await Payment.create(
    months.map((m, i) => ({
      ...key,
      month: m,
      amount: batch.monthlyFee,
      method: "PAYHERE",
      status: "PENDING",
      ...(i === 0 ? { payhereOrderId: orderId } : {}),
      ...(groupId ? { groupId } : {}),
    })),
    { ordered: true },
  );

  const [first, last] = splitName(student.name);
  const currency = "LKR";
  const fields: Record<string, string> = {
    merchant_id: cfg.merchantId,
    return_url: `${cfg.appUrl}/dashboard/payments/return?order=${encodeURIComponent(orderId)}`,
    cancel_url: `${cfg.appUrl}/dashboard/payments?cancelled=${encodeURIComponent(orderId)}`,
    notify_url: `${cfg.appUrl}/api/webhooks/payhere`,
    order_id: orderId,
    items: `${batch.title} — ${monthsText(months)}`.slice(0, 100),
    currency,
    amount: formatAmount(total),
    first_name: first,
    last_name: last,
    // Phone-only students have a placeholder address (D-5); PayHere only needs a well-formed one.
    email: student.email,
    phone: student.phoneNumber || "0000000000",
    address: (student.school || student.district || "Sri Lanka").slice(0, 100),
    city: (student.district || "Colombo").slice(0, 50),
    country: "Sri Lanka",
    custom_1: String(studentId),
    hash: checkoutHash({ merchantId: cfg.merchantId, orderId, amount: total, currency, merchantSecret: cfg.merchantSecret }),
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
  const group = payment.groupId ? await Payment.find({ groupId: payment.groupId, method: "PAYHERE" }).sort({ month: 1 }).lean() : [payment];
  const ids = group.map((p) => p._id);
  const total = group.reduce((n, p) => n + p.amount, 0);
  // The signature covers the amount, but we also check it is OUR price for this order.
  if (f.payhere_currency !== "LKR" || f.payhere_amount !== formatAmount(total)) {
    console.error("[payhere] amount mismatch", { order: f.order_id, got: `${f.payhere_amount} ${f.payhere_currency}`, want: total });
    return { httpStatus: 400, outcome: "amount-mismatch" };
  }
  const payherePaymentId = typeof f.payment_id === "string" ? f.payment_id.slice(0, 40) : undefined;

  if (code === PAYHERE_STATUS.SUCCESS) return complete(ids, payherePaymentId);
  if (code === PAYHERE_STATUS.CHARGEDBACK) return chargeback(ids, payherePaymentId);
  if (code === PAYHERE_STATUS.CANCELLED || code === PAYHERE_STATUS.FAILED) {
    // Never overwrite a payment that already completed.
    await Payment.updateMany(
      { _id: { $in: ids }, status: "PENDING" },
      { $set: { status: "REJECTED", payhereStatus: code, payherePaymentId, rejectionReason: code === -1 ? "Online payment cancelled." : "Online payment failed." } },
    );
    return { httpStatus: 200, outcome: "not-paid" };
  }
  await Payment.updateMany({ _id: { $in: ids }, status: "PENDING" }, { $set: { payhereStatus: code, payherePaymentId } });
  return { httpStatus: 200, outcome: "pending" };
}

async function complete(ids: Types.ObjectId[], payherePaymentId?: string): Promise<NotifyResult> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async (s) => {
      const now = new Date();
      // A failed/cancelled notify can be followed by success on retry, so REJECTED may complete too.
      const open = await Payment.find({ _id: { $in: ids }, status: { $ne: "COMPLETED" } }).session(s).lean();
      if (!open.length) return { httpStatus: 200, outcome: "already-completed" } as const;
      await Payment.updateMany(
        { _id: { $in: open.map((p) => p._id) } },
        { $set: { status: "COMPLETED", payhereStatus: 2, payherePaymentId, verifiedAt: now }, $unset: { rejectionReason: 1 } },
        { session: s },
      );
      let granted = 0;
      for (const p of open) {
        const key = { studentId: p.studentId, batchId: p.batchId };
        const card = await StudentCard.findOne({ ...key, month: p.month }).session(s).lean();
        if (card?.status === "ACTIVE") {
          // Paid twice for this month (cash or another checkout got there first): keep the first, flag for a refund.
          await Payment.updateOne({ _id: p._id }, { $set: { notes: "Paid twice for this month — refund this payment." } }, { session: s });
          continue;
        }
        // A slip still waiting for this month is no longer needed.
        await supersedeSlips(s, key, [p.month], now, "Paid online instead.");
        await grantCard(s, { ...key, month: p.month, paymentId: p._id });
        granted += 1;
      }
      return { httpStatus: 200, outcome: granted === open.length ? "completed" : granted ? "partly-duplicate" : "duplicate" } as const;
    });
  } finally {
    await session.endSession();
  }
}

async function chargeback(ids: Types.ObjectId[], payherePaymentId?: string): Promise<NotifyResult> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async (s) => {
      const res = await Payment.updateMany(
        { _id: { $in: ids } },
        { $set: { status: "REJECTED", payhereStatus: -3, payherePaymentId, rejectionReason: "Charged back by the bank." } },
        { session: s },
      );
      if (res.matchedCount === 0) return { httpStatus: 200, outcome: "gone" } as const;
      // Only the cards these payments paid for are revoked.
      await StudentCard.updateMany({ paymentId: { $in: ids }, status: "ACTIVE" }, { $set: { status: "EXPIRED" } }, { session: s });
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
  const group = p.groupId ? await Payment.find({ groupId: p.groupId, method: "PAYHERE" }).sort({ month: 1 }).lean() : [p];
  const batch = await Batch.findById(p.batchId, { title: 1 }).lean();
  return {
    status: p.status as "PENDING" | "COMPLETED" | "REJECTED",
    payhereStatus: p.payhereStatus ?? null,
    amount: group.reduce((n, x) => n + x.amount, 0),
    month: p.month,
    months: group.map((x) => x.month),
    batchId: String(p.batchId),
    batchTitle: batch?.title ?? "Deleted batch",
    duplicate: group.some((x) => x.notes?.startsWith("Paid twice")),
  };
}
