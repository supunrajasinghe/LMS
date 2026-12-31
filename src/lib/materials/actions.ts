"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AUDIENCE_FIELDS, audienceDoc, audienceShape, audienceUnset, missingAudience, refineAudience } from "@/lib/audience-server";
import { assertRole } from "@/lib/auth/session";
import { connectDb } from "@/lib/db/mongoose";
import { fieldErrorsOf, pick, type ActionState } from "@/lib/forms/state";
import { storage } from "@/lib/storage";
import { UploadError, verifyUpload } from "@/lib/uploads/server";
import { youtubeId } from "@/lib/video";
import { Material, MATERIAL_TYPES } from "@/models/Material";

const FIELDS = ["id", "title", "description", "type", ...AUDIENCE_FIELDS, "year", "videoUrl", "r2Key", "fileName"] as const;

const schema = z
  .object({
    id: z.string().regex(/^([a-f0-9]{24})?$/),
    title: z.string().trim().min(3, "Give it a title").max(200),
    description: z.string().trim().max(2000),
    type: z.enum(MATERIAL_TYPES, { message: "Choose a type" }),
    ...audienceShape,
    year: z.string().refine((v) => v === "" || /^(19|20)\d{2}$/.test(v), "Enter a year like 2024"),
    videoUrl: z.string().trim(),
    r2Key: z.string(),
    fileName: z.string().max(200),
  })
  .superRefine((d, ctx) => {
    refineAudience(d, ctx);
    if (d.type === "VIDEO") {
      if (!youtubeId(d.videoUrl)) ctx.addIssue({ code: "custom", path: ["videoUrl"], message: "Paste a YouTube link" });
    } else if (!d.r2Key && !d.id) {
      ctx.addIssue({ code: "custom", path: ["r2Key"], message: "Upload the file" });
    }
  });
type MaterialInput = z.infer<typeof schema>;

async function readForm(form: FormData): Promise<{ values: Record<string, string>; d: MaterialInput; problem?: undefined } | { problem: ActionState }> {
  const values = pick(form, FIELDS);
  const parsed = schema.safeParse(values);
  if (!parsed.success) return { problem: { fieldErrors: fieldErrorsOf(parsed.error), values } };
  await connectDb();
  const missing = await missingAudience(parsed.data);
  return missing ? { problem: { fieldErrors: missing, values } } : { values, d: parsed.data };
}

export async function createMaterialAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertRole("ADMIN");
  const read = await readForm(form);
  if (read.problem) return read.problem;
  const { d, values } = read;

  let file: { r2Key: string; fileName: string; fileSize: number; contentType: string | undefined } | null = null;
  if (d.type !== "VIDEO") {
    if (!d.r2Key) return { fieldErrors: { r2Key: "Upload the file" }, values };
    try {
      const info = await verifyUpload("material", admin.id, d.r2Key, d.visibility);
      file = { r2Key: d.r2Key, fileName: d.fileName || "file", fileSize: info.size, contentType: info.contentType ?? undefined };
    } catch (error) {
      if (error instanceof UploadError) return { fieldErrors: { r2Key: error.message }, values: { ...values, r2Key: "" } };
      throw error;
    }
  }

  const made = await Material.create({
    title: d.title,
    description: d.description,
    type: d.type,
    ...audienceDoc(d),
    ...(d.year ? { year: d.year } : {}),
    ...(d.type === "VIDEO" ? { videoUrl: d.videoUrl } : file),
    isPublished: true,
  });
  revalidatePath("/admin/materials");
  revalidatePath("/");
  // The form keeps who can open it, the type and the year for the next upload.
  return { ok: true, id: String(made._id), message: `"${d.title}" added${d.visibility === "PUBLIC" ? " to free materials" : ""}.`, values: { type: d.type, year: d.year } };
}

/** Name, details and who can open it. The file stays; a new one is a new material. */
export async function updateMaterialAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await assertRole("ADMIN");
  const read = await readForm(form);
  if (read.problem) return read.problem;
  const { d, values } = read;
  const m = d.id ? await Material.findById(d.id, { type: 1, visibility: 1, r2Key: 1 }).lean() : null;
  if (!m) return { error: "That material no longer exists.", values };
  if ((m.type === "VIDEO") !== (d.type === "VIDEO")) return { error: "A video can't become a file, or a file a video.", values };
  // Free files are in the public bucket: a paid one there could be opened by anyone.
  if (m.r2Key && (m.visibility === "PUBLIC") !== (d.visibility === "PUBLIC")) return { error: "To move a file between free and paid, add it again and delete this one.", values };

  const unset = { ...audienceUnset(d), ...(d.year ? {} : { year: "" }) };
  await Material.updateOne(
    { _id: m._id },
    {
      $set: { title: d.title, description: d.description, type: d.type, ...audienceDoc(d), ...(d.year ? { year: d.year } : {}), ...(d.type === "VIDEO" ? { videoUrl: d.videoUrl } : {}) },
      ...(Object.keys(unset).length ? { $unset: unset } : {}),
    },
  );
  revalidatePath("/admin/materials");
  revalidatePath("/");
  redirect("/admin/materials");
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
