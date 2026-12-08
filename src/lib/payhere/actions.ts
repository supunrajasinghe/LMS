"use server";
import { z } from "zod";
import { assertRole } from "@/lib/auth/session";
import { CardError } from "@/lib/cards/service";
import { MAX_MONTHS_PER_PAYMENT, payableMonths } from "@/lib/months";
import { startCheckout, type CheckoutForm } from "./service";

const schema = z.object({
  batchId: z.string().regex(/^[a-f0-9]{24}$/, "Choose a batch"),
  month: z.string().refine((m) => payableMonths().includes(m), "Choose a month"),
  count: z.number().int().min(1).max(MAX_MONTHS_PER_PAYMENT),
});

export type CheckoutResult = { ok: true; form: CheckoutForm } | { ok: false; error: string };

/** Records a PENDING online payment and returns the signed PayHere form to post. */
export async function startPayhereAction(batchId: string, month: string, count = 1): Promise<CheckoutResult> {
  const user = await assertRole("STUDENT");
  const parsed = schema.safeParse({ batchId, month, count });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  try {
    const form = await startCheckout(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber,
        district: user.district,
        school: user.school,
      },
      parsed.data.batchId,
      parsed.data.month,
      parsed.data.count,
    );
    return { ok: true, form };
  } catch (error) {
    if (error instanceof CardError) return { ok: false, error: error.message };
    throw error;
  }
}
