"use server";
import { isPdfKey } from "./constants";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertRole } from "@/lib/auth/session";
import { UploadError, verifyUpload } from "@/lib/uploads/server";
import { ExamError, findSubmission, saveMcqAnswer, startMcq, submitEssay, submitMcq } from "./service";

export async function startMcqAction(examId: string): Promise<{ error?: string }> {
  const user = await assertRole("STUDENT");
  try {
    await startMcq(user, examId);
  } catch (error) {
    if (error instanceof ExamError) return { error: error.message };
    throw error;
  }
  redirect(`/dashboard/exams/${examId}`);
}

export async function saveAnswerAction(examId: string, questionIndex: number, optionIndex: number): Promise<{ error?: string; expired?: boolean }> {
  const user = await assertRole("STUDENT");
  try {
    await saveMcqAnswer(user, examId, questionIndex, optionIndex);
    return {};
  } catch (error) {
    if (error instanceof ExamError) return { error: error.message, expired: error.message.startsWith("Time is up") };
    throw error;
  }
}

export async function submitMcqAction(examId: string): Promise<{ error?: string }> {
  const user = await assertRole("STUDENT");
  try {
    await submitMcq(user, examId);
  } catch (error) {
    if (error instanceof ExamError) return { error: error.message };
    throw error;
  }
  revalidatePath("/dashboard", "layout");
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
