"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth/session";
import { fieldErrorsOf, pick, type ActionState } from "@/lib/forms/state";
import { MAX_MONTHS_PER_PAYMENT, payableMonths } from "@/lib/months";
import { noticeText } from "@/lib/sms/notice-text";
import { notifyStudent } from "@/lib/sms/notices";
import { UploadError, verifyUpload } from "@/lib/uploads/server";
import {
  approvePayment,
  CardError,
  markCashPayment,
  refundPayment,
  rejectPayment,
  restoreCard,
  revokeCard,
  submitSlipPayment,
} from "./service";

const objectId = z.string().regex(/^[a-f0-9]{24}$/, "Choose a batch");
/** How many consecutive months one payment covers (D-29). */
const monthCount = z.coerce.number().int().min(1).max(MAX_MONTHS_PER_PAYMENT, `At most ${MAX_MONTHS_PER_PAYMENT} months`);

/* ---------- student ---------- */

const slipSchema = z.object({
  batchId: objectId,
  month: z.string().refine((m) => payableMonths().includes(m), "Choose a month"),
  count: monthCount,
  slipKey: z.string().min(1, "Upload a photo of the slip"),
});

export async function submitSlipAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await assertRole("STUDENT");
  const values = pick(form, ["batchId", "month", "count", "slipKey"]);
  const parsed = slipSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error), values };
  let paymentId: string;
  try {
    await verifyUpload("slip", user.id, parsed.data.slipKey);
    paymentId = await submitSlipPayment({ studentId: user.id, ...parsed.data });
  } catch (error) {
    if (error instanceof UploadError) return { fieldErrors: { slipKey: error.message }, values: { ...values, slipKey: "" } };
    if (error instanceof CardError) return { error: error.message, values };
    throw error;
  }
  revalidatePath("/dashboard", "layout");
  return {
    ok: true,
    id: paymentId,
    message: parsed.data.count > 1
      ? `Slip sent for ${parsed.data.count} months. They unlock as soon as the teacher approves it.`
      : "Slip sent. Your card unlocks as soon as the teacher approves it.",
  };
}

/* ---------- admin ---------- */

function failure(error: unknown): { error: string } {
  if (error instanceof CardError) return { error: error.message };
  throw error;
}

export async function approvePaymentAction(paymentId: string): Promise<{ error?: string }> {
  const admin = await assertRole("ADMIN");
  try {
    const paid = await approvePayment(paymentId, admin.id);
    notifyStudent("slipApproved", paid.studentId, (site) => noticeText.slipApproved(site, paid.batchTitle, paid.months));
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin", "layout");
  return {};
}

export async function rejectPaymentAction(paymentId: string, reason: string): Promise<{ error?: string }> {
  const admin = await assertRole("ADMIN");
  try {
    const r = await rejectPayment(paymentId, admin.id, reason);
    notifyStudent("slipRejected", r.studentId, (site) => noticeText.slipRejected(site, r.batchTitle, r.months, r.reason));
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin", "layout");
  return {};
}

const cashSchema = z.object({
  studentId: z.string().regex(/^[a-f0-9]{24}$/, "Choose a student"),
  batchId: objectId,
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose a month"),
  count: monthCount,
  notes: z.string().max(500),
});

export async function markCashAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertRole("ADMIN");
  const values = pick(form, ["studentId", "batchId", "month", "count", "notes"]);
  const parsed = cashSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error), values };
  let paymentId: string;
  try {
    const paid = await markCashPayment({ ...parsed.data, adminId: admin.id });
    paymentId = paid.paymentId;
    notifyStudent("cashRecorded", paid.studentId, (site) => noticeText.cashRecorded(site, paid.batchTitle, paid.months, paid.amount));
  } catch (error) {
    if (error instanceof CardError) return { error: error.message, values };
    throw error;
  }
  revalidatePath("/admin", "layout");
  const n = parsed.data.count;
  return {
    ok: true,
    id: paymentId,
    message: n > 1 ? `Marked ${n} months as paid in cash. The cards are active.` : "Marked as paid in cash. The card is active.",
    values: { batchId: values.batchId, month: values.month },
  };
}

/* ---------- admin: revoke / restore / refund (D-22) ---------- */

async function adminRun(fn: (adminId: string) => Promise<unknown>): Promise<{ error?: string }> {
  const admin = await assertRole("ADMIN");
  try {
    await fn(admin.id);
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/dashboard", "layout");
  return {};
}

export async function revokeCardAction(cardId: string, note: string) {
  return adminRun((adminId) => revokeCard(cardId, adminId, note));
}

export async function restoreCardAction(cardId: string) {
  return adminRun(() => restoreCard(cardId));
}

export async function refundPaymentAction(paymentId: string, note: string) {
  return adminRun((adminId) => refundPayment(paymentId, adminId, note));
}
