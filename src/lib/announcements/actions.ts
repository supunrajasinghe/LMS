"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth/session";
import { fieldErrorsOf, pick, type ActionState } from "@/lib/forms/state";
import { AnnouncementError, audienceInfo, deleteAnnouncement, postAnnouncement } from "./service";
import { EXPIRY_DAYS } from "./text";

const schema = z.object({
  title: z.string().trim().min(3, "Write a short title").max(80, "Keep the title under 80 characters"),
  body: z.string().trim().min(3, "Write the announcement").max(1000, "Keep it under 1000 characters"),
  batchId: z.union([z.literal(""), z.string().regex(/^[a-f0-9]{24}$/)]),
  days: z.coerce.number().refine((d) => (EXPIRY_DAYS as readonly number[]).includes(d), "Choose how long to show it"),
  sms: z.enum(["", "on"]),
});

export async function postAnnouncementAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertRole("ADMIN");
  const values = pick(form, ["title", "body", "batchId", "days", "sms"]);
  const parsed = schema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error), values };
  const { title, body, batchId, days, sms } = parsed.data;
  let res: Awaited<ReturnType<typeof postAnnouncement>>;
  try {
    res = await postAnnouncement({ title, body, batchId: batchId || null, days, sendSms: sms === "on", adminId: admin.id });
  } catch (error) {
    if (error instanceof AnnouncementError) return { error: error.message, values };
    throw error;
  }
  revalidatePath("/admin/announcements");
  revalidatePath("/dashboard");
  const who = `${res.students} student${res.students === 1 ? "" : "s"}`;
  return { ok: true, id: res.id, message: res.sms ? `Posted to ${who}. Sending ${res.sms} SMS…` : `Posted to ${who}.` };
}

/** How many students a post would reach, for the form (D-32). */
export async function audienceInfoAction(batchId: string) {
  await assertRole("ADMIN");
  if (batchId && !/^[a-f0-9]{24}$/.test(batchId)) return null;
  return audienceInfo(batchId || null);
}

export async function deleteAnnouncementAction(id: string): Promise<{ error?: string }> {
  await assertRole("ADMIN");
  try {
    await deleteAnnouncement(id);
  } catch (error) {
    if (error instanceof AnnouncementError) return { error: error.message };
    throw error;
  }
  revalidatePath("/admin/announcements");
  revalidatePath("/dashboard");
  return {};
}
