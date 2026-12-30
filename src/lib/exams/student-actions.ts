"use server";
import { MAX_WRITTEN_LENGTH } from "./sheet";
import { isPdfKey } from "./constants";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertRole } from "@/lib/auth/session";
import { UploadError, verifyUpload } from "@/lib/uploads/server";
import { saveAnswer, startAttempt, submitAttempt } from "./attempts";
import { ExamError, findSubmission, submitEssay } from "./service";

export async function startAttemptAction(examId: string): Promise<{ error?: string }> {
  const user = await assertRole("STUDENT");
  try {
    await startAttempt(user, examId);
  } catch (error) {
    if (error instanceof ExamError) return { error: error.message };
    throw error;
  }
  redirect(`/dashboard/exams/${examId}`);
}

const answerSchema = z.object({ selected: z.array(z.number().int()).max(6), text: z.string().max(MAX_WRITTEN_LENGTH) });

export async function saveAnswerAction(examId: string, questionIndex: number, answer: { selected: number[]; text: string }): Promise<{ error?: string; expired?: boolean }> {
  const user = await assertRole("STUDENT");
  const parsed = answerSchema.safeParse(answer);
  if (!parsed.success || !Number.isInteger(questionIndex)) return { error: "Bad answer." };
  try {
    await saveAnswer(user, examId, questionIndex, parsed.data);
    return {};
  } catch (error) {
    if (error instanceof ExamError) return { error: error.message, expired: error.message.startsWith("Time is up") };
    throw error;
  }
}

export async function submitAttemptAction(examId: string): Promise<{ error?: string }> {
  const user = await assertRole("STUDENT");
  try {
    await submitAttempt(user, examId);
  } catch (error) {
    if (error instanceof ExamError) return { error: error.message };
    throw error;
  }
  revalidatePath("/dashboard", "layout");
  revalidatePath("/admin", "layout");
  redirect(`/dashboard/exams/${examId}`);
}

export async function submitEssayAction(examId: string, keys: string[]): Promise<{ error?: string }> {
  const user = await assertRole("STUDENT");
  if (!Array.isArray(keys) || keys.some((k) => typeof k !== "string")) return { error: "Bad request." };
  try {
    const existing = await findSubmission(examId, user.id).catch(() => null);
    const known = new Set(existing?.essayImageR2Keys ?? []);
    for (const k of keys) if (!known.has(k)) await verifyUpload(isPdfKey(k) ? "answer-pdf" : "answer", user.id, k);
    await submitEssay(user, examId, keys);
  } catch (error) {
    if (error instanceof ExamError || error instanceof UploadError) return { error: error.message };
    throw error;
  }
  revalidatePath("/dashboard", "layout");
  revalidatePath("/admin", "layout");
  return {};
}
