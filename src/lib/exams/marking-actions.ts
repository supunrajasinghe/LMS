"use server";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth/session";
import { UploadError, verifyUpload } from "@/lib/uploads/server";
import { connectDb } from "@/lib/db/mongoose";
import { Submission } from "@/models/Submission";
import { noticeText } from "@/lib/sms/notice-text";
import { notifyStudent } from "@/lib/sms/notices";
import { ExamError, gradeEssay } from "./service";

export async function gradeEssayAction(input: {
  submissionId: string;
  score: number;
  feedback: string;
  correctedKeys: string[];
}): Promise<{ error?: string }> {
  const admin = await assertRole("ADMIN");
  if (!Array.isArray(input.correctedKeys) || input.correctedKeys.some((k) => typeof k !== "string")) return { error: "Bad request." };
  try {
    await connectDb();
    const sub = /^[a-f0-9]{24}$/.test(input.submissionId)
      ? await Submission.findById(input.submissionId, { correctedImageR2Keys: 1 }).lean()
      : null;
    const known = new Set(sub?.correctedImageR2Keys ?? []);
    for (const k of input.correctedKeys) if (!known.has(k)) await verifyUpload("corrected", admin.id, k);
    const r = await gradeEssay({ ...input, score: Number(input.score), adminId: admin.id });
    if (r.firstGrade) notifyStudent("essayMarked", r.studentId, (site) => noticeText.essayMarked(site, r.examTitle, r.score, r.total));
  } catch (error) {
    if (error instanceof ExamError || error instanceof UploadError) return { error: error.message };
    throw error;
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/dashboard", "layout");
  return {};
}
