"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth/session";
import { connectDb } from "@/lib/db/mongoose";
import { fieldErrorsOf, pick, type ActionState } from "@/lib/forms/state";
import { isMonthKey } from "@/lib/months";
import { storage } from "@/lib/storage";
import { UploadError, verifyUpload } from "@/lib/uploads/server";
import { youtubeId } from "@/lib/video";
import { Batch } from "@/models/Batch";
import { Material, MATERIAL_TYPES, VISIBILITIES } from "@/models/Material";

const FIELDS = ["title", "description", "type", "visibility", "batchId", "month", "year", "videoUrl", "r2Key", "fileName"] as const;

const schema = z
  .object({
    title: z.string().trim().min(3, "Give it a title").max(200),
    description: z.string().trim().max(2000),
    type: z.enum(MATERIAL_TYPES, { message: "Choose a type" }),
    visibility: z.enum(VISIBILITIES),
    batchId: z.string(),
    month: z.string(),
    year: z.string().refine((v) => v === "" || /^(19|20)\d{2}$/.test(v), "Enter a year like 2024"),
    videoUrl: z.string().trim(),
    r2Key: z.string(),
    fileName: z.string().max(200),
  })
  .superRefine((d, ctx) => {
    if (d.visibility === "PAID") {
      if (!/^[a-f0-9]{24}$/.test(d.batchId)) ctx.addIssue({ code: "custom", path: ["batchId"], message: "Choose the batch" });
      if (!isMonthKey(d.month)) ctx.addIssue({ code: "custom", path: ["month"], message: "Choose the month" });
    }
    if (d.type === "VIDEO") {
      if (!youtubeId(d.videoUrl)) ctx.addIssue({ code: "custom", path: ["videoUrl"], message: "Paste a YouTube link" });
    } else if (!d.r2Key) {
      ctx.addIssue({ code: "custom", path: ["r2Key"], message: "Upload the file" });
    }
  });

export async function createMaterialAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertRole("ADMIN");
  const values = pick(form, FIELDS);
  const parsed = schema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error), values };
  const d = parsed.data;
  await connectDb();
  if (d.visibility === "PAID" && !(await Batch.exists({ _id: d.batchId }))) {
    return { fieldErrors: { batchId: "That batch no longer exists" }, values };
  }

  let file: { r2Key: string; fileName: string; fileSize: number; contentType: string | undefined } | null = null;
  if (d.type !== "VIDEO") {
    try {
      const info = await verifyUpload("material", admin.id, d.r2Key, d.visibility);
      file = { r2Key: d.r2Key, fileName: d.fileName || "file", fileSize: info.size, contentType: info.contentType ?? undefined };
    } catch (error) {
      if (error instanceof UploadError) return { fieldErrors: { r2Key: error.message }, values: { ...values, r2Key: "" } };
      throw error;
    }
  }

  await Material.create({
    title: d.title,
    description: d.description,
    type: d.type,
    visibility: d.visibility,
    ...(d.visibility === "PAID" ? { batchId: d.batchId, month: d.month } : {}),
    ...(d.year ? { year: d.year } : {}),
    ...(d.type === "VIDEO" ? { videoUrl: d.videoUrl } : file),
    isPublished: true,
  });
  revalidatePath("/admin/materials");
  revalidatePath("/");
  return {
    ok: true,
    message: `"${d.title}" added${d.visibility === "PUBLIC" ? " to free materials" : ""}.`,
    // keep batch/month/visibility for the next upload in the same month
    values: { visibility: d.visibility, batchId: d.batchId, month: d.month, type: d.type, year: d.year },
  };
}

export async function setMaterialPublishedAction(id: string, isPublished: boolean): Promise<void> {
  await assertRole("ADMIN");
  if (!/^[a-f0-9]{24}$/.test(id)) return;
  await connectDb();
  await Material.updateOne({ _id: id }, { $set: { isPublished } });
  revalidatePath("/admin/materials");
}

export async function deleteMaterialAction(id: string): Promise<{ error?: string }> {
  await assertRole("ADMIN");
  if (!/^[a-f0-9]{24}$/.test(id)) return { error: "Not found" };
  await connectDb();
  const m = await Material.findByIdAndDelete(id).lean();
  if (m?.r2Key) {
    await storage()
      .delete(m.visibility === "PUBLIC" ? "public" : "private", m.r2Key)
      .catch((e) => console.error("[materials] file delete failed:", e));
  }
  revalidatePath("/admin/materials");
  revalidatePath("/");
  return {};
}
