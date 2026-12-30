"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth/session";
import { fieldErrorsOf, pick, type ActionState } from "@/lib/forms/state";
import { pushLater } from "@/lib/push/service";
import { pushText } from "@/lib/push/text";
import { noticeText } from "@/lib/sms/notice-text";
import { notifyStudent } from "@/lib/sms/notices";
import {
  approvePayment,
  CardError,
  markCashPayment,
  refundPayment,
  rejectPayment,
  restoreCard,
  revokeCard,
} from "./service";
import { batchField, monthCount, sendSlip } from "./slip";

/* ---------- student ---------- */

export async function submitSlipAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await assertRole("STUDENT");
  const values = pick(form, ["batchId", "month", "count", "slipKey"]);
  const sent = await sendSlip(user.id, values);
  if (!sent.ok) return { error: sent.error, fieldErrors: sent.fieldErrors, values: sent.fieldErrors?.slipKey ? { ...values, slipKey: "" } : values };
  revalidatePath("/dashboard", "layout");
  return { ok: true, id: sent.id, message: sent.message };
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
    pushLater([paid.studentId], pushText.approved(paid.batchTitle, paid.months));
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
    pushLater([r.studentId], pushText.rejected(r.batchTitle, r.months, r.reason));
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin", "layout");
  return {};
}

const cashSchema = z.object({
  studentId: z.string().regex(/^[a-f0-9]{24}$/, "Choose a student"),
  batchId: batchField,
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
    pushLater([paid.studentId], pushText.approved(paid.batchTitle, paid.months));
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
