import "server-only";
// A student's bank slip, from the website form or the app: checked, then queued for the teacher.
import { z } from "zod";
import { fieldErrorsOf } from "@/lib/forms/state";
import { MAX_MONTHS_PER_PAYMENT, payableMonths } from "@/lib/months";
import { UploadError, verifyUpload } from "@/lib/uploads/server";
import { CardError, submitSlipPayment } from "./service";

export const batchField = z.string().regex(/^[a-f0-9]{24}$/, "Choose a batch");
/** How many consecutive months one payment covers (D-29). */
export const monthCount = z.coerce.number().int().min(1).max(MAX_MONTHS_PER_PAYMENT, `At most ${MAX_MONTHS_PER_PAYMENT} months`);

const slipSchema = z.object({
  batchId: batchField,
  month: z.string().refine((m) => payableMonths().includes(m), "Choose a month"),
  count: monthCount,
  slipKey: z.string().min(1, "Upload a photo of the slip"),
});

export type SlipResult = { ok: true; id: string; message: string } | { ok: false; error?: string; fieldErrors?: Record<string, string> };

export async function sendSlip(studentId: string, input: Record<string, unknown>): Promise<SlipResult> {
  const parsed = slipSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error) };
  const { count, slipKey } = parsed.data;
  try {
    await verifyUpload("slip", studentId, slipKey);
    const id = await submitSlipPayment({ studentId, ...parsed.data });
    return {
      ok: true,
      id,
      message: count > 1
        ? `Slip sent for ${count} months. They unlock as soon as the teacher approves it.`
        : "Slip sent. Your card unlocks as soon as the teacher approves it.",
    };
  } catch (error) {
    if (error instanceof UploadError) return { ok: false, fieldErrors: { slipKey: error.message } };
    if (error instanceof CardError) return { ok: false, error: error.message };
    throw error;
  }
}
