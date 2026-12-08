"use server";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth/session";
import type { SiteSettings } from "@/lib/site";
import { UploadError, verifyUpload } from "@/lib/uploads/server";
import { siteSchema, settingsErrors } from "./schema";
import { getSite, saveSite } from "./site";

export type SettingsResult = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

export async function saveSettingsAction(input: SiteSettings): Promise<SettingsResult> {
  const admin = await assertRole("ADMIN");
  const parsed = siteSchema.safeParse(input);
  if (!parsed.success) return { error: "Some fields need fixing.", fieldErrors: settingsErrors(parsed.error) };
  const value = parsed.data;
  const current = await getSite();
  if (value.teacher.photoKey && value.teacher.photoKey !== current.teacher.photoKey) {
    try {
      await verifyUpload("site-image", admin.id, value.teacher.photoKey);
    } catch (error) {
      if (error instanceof UploadError) return { fieldErrors: { "teacher.photoKey": error.message } };
      throw error;
    }
  }
  await saveSite(value, admin.id);
  // Every page shows the name; the home page shows the rest.
  revalidatePath("/", "layout");
  return { ok: true };
}
