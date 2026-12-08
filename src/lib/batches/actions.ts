"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertRole } from "@/lib/auth/session";
import { connectDb } from "@/lib/db/mongoose";
import { fieldErrorsOf, pick, type ActionState } from "@/lib/forms/state";
import { Batch } from "@/models/Batch";

const FIELDS = ["title", "description", "examYear", "monthlyFee", "isActive"] as const;

const batchSchema = z.object({
  title: z.string().trim().min(3, "Give the batch a name").max(120),
  description: z.string().trim().max(2000),
  examYear: z.string().regex(/^20\d{2}$/, "Enter the A/L year, e.g. 2027"),
  monthlyFee: z.coerce.number({ message: "Enter the fee" }).int("Whole rupees only").min(0).max(1_000_000),
  isActive: z.string().transform((v) => v === "on" || v === "true"),
});

export async function saveBatchAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await assertRole("ADMIN");
  const values = pick(form, FIELDS);
  const parsed = batchSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error), values };
  const id = String(form.get("id") ?? "");
  await connectDb();
  if (id) {
    if (!/^[a-f0-9]{24}$/.test(id) || !(await Batch.findByIdAndUpdate(id, { $set: parsed.data }))) {
      return { error: "That batch no longer exists.", values };
    }
  } else {
    await Batch.create(parsed.data);
  }
  revalidatePath("/admin/batches");
  if (id) redirect("/admin/batches");
  return { ok: true, message: `Batch "${parsed.data.title}" created.` };
}

export async function toggleBatchAction(id: string, isActive: boolean): Promise<void> {
  await assertRole("ADMIN");
  if (!/^[a-f0-9]{24}$/.test(id)) return;
  await connectDb();
  await Batch.updateOne({ _id: id }, { $set: { isActive } });
  revalidatePath("/admin/batches");
}
