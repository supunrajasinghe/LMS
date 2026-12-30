"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth/session";
import { UploadError, verifyUpload } from "@/lib/uploads/server";
import { connectDb } from "@/lib/db/mongoose";
import { Submission } from "@/models/Submission";
import { pushLater } from "@/lib/push/service";
import { pushText } from "@/lib/push/text";
import { noticeText } from "@/lib/sms/notice-text";
import { notifyStudent } from "@/lib/sms/notices";
import { ExamError, gradeEssay } from "./service";
import { markWritten } from "./attempts";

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
    if (r.firstGrade) {
      notifyStudent("essayMarked", r.studentId, (site) => noticeText.essayMarked(site, r.examTitle, r.score, r.total));
      pushLater([r.studentId], pushText.marked(r.examId, r.examTitle));
    }
  } catch (error) {
    if (error instanceof ExamError || error instanceof UploadError) return { error: error.message };
    throw error;
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/dashboard", "layout");
  return {};
}

const writtenSchema = z.object({
  submissionId: z.string(),
  marks: z.array(z.object({ questionIndex: z.number().int().min(0), marks: z.number().min(0) })).max(100),
  feedback: z.string(),
});

/** Marks the written answers of an answer sheet (plan 0001 D-40). */
export async function markWrittenAction(input: z.infer<typeof writtenSchema>): Promise<{ error?: string; final?: boolean }> {
  const admin = await assertRole("ADMIN");
  const parsed = writtenSchema.safeParse(input);
  if (!parsed.success) return { error: "Bad request." };
  let final: boolean;
  try {
    const r = await markWritten({ ...parsed.data, adminId: admin.id });
    final = r.final;
    // Both wait until results are out (D-39).
    if (r.firstGrade && r.released) {
      notifyStudent("essayMarked", r.studentId, (site) => noticeText.essayMarked(site, r.examTitle, r.score, r.total));
      pushLater([r.studentId], pushText.marked(r.examId, r.examTitle));
    }
  } catch (error) {
    if (error instanceof ExamError) return { error: error.message };
    throw error;
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/dashboard", "layout");
  return { final };
}
