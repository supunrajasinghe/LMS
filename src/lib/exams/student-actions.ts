"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertRole } from "@/lib/auth/session";
import { UploadError } from "@/lib/uploads/server";
import { answerSchema } from "./answer-schema";
import { saveAnswer, startAttempt, submitAttempt } from "./attempts";
import { ExamError, submitEssay, TimeUpError } from "./service";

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

export async function saveAnswerAction(examId: string, questionIndex: number, answer: { selected: number[]; text: string }): Promise<{ error?: string; expired?: boolean }> {
  const user = await assertRole("STUDENT");
  const parsed = answerSchema.safeParse(answer);
  if (!parsed.success || !Number.isInteger(questionIndex)) return { error: "Bad answer." };
  try {
    await saveAnswer(user, examId, questionIndex, parsed.data);
    return {};
  } catch (error) {
    if (error instanceof ExamError) return { error: error.message, expired: error instanceof TimeUpError };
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
    await submitEssay(user, examId, keys);
  } catch (error) {
    if (error instanceof ExamError || error instanceof UploadError) return { error: error.message };
    throw error;
  }
  revalidatePath("/dashboard", "layout");
  revalidatePath("/admin", "layout");
  return {};
}
