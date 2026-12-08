"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertRole } from "@/lib/auth/session";
import { connectDb } from "@/lib/db/mongoose";
import { fieldErrorsOf, pick, type ActionState } from "@/lib/forms/state";
import { isMonthKey } from "@/lib/months";
import { storage } from "@/lib/storage";
import { UploadError, verifyUpload } from "@/lib/uploads/server";
import { Batch } from "@/models/Batch";
import { Exam } from "@/models/Exam";
import { Submission } from "@/models/Submission";
import { EXAM_TYPES, MAX_OPTIONS, MAX_QUESTIONS, MIN_OPTIONS } from "./constants";

const FIELDS = ["id", "title", "instructions", "type", "visibility", "batchId", "month", "durationMinutes", "totalMarks", "paperKey", "paperFileName", "questions", "isPublished"] as const;

const questionSchema = z
  .object({
    questionText: z.string().trim().max(4000),
    questionImageR2Key: z.string().optional().nullable(),
    options: z.array(z.string().trim().max(1000)).min(MIN_OPTIONS).max(MAX_OPTIONS),
    correctOptionIndex: z.number().int().min(0),
    explanation: z.string().trim().max(4000).default(""),
  })
  .superRefine((q, ctx) => {
    if (!q.questionText && !q.questionImageR2Key) ctx.addIssue({ code: "custom", message: "has no question text or picture" });
    if (q.options.some((o) => !o)) ctx.addIssue({ code: "custom", message: "has an empty option" });
    if (q.correctOptionIndex >= q.options.length) ctx.addIssue({ code: "custom", message: "needs a correct answer" });
  });

const schema = z
  .object({
    id: z.string(),
    title: z.string().trim().min(3, "Give the exam a title").max(200),
    instructions: z.string().trim().max(4000),
    type: z.enum(EXAM_TYPES),
    visibility: z.enum(["PUBLIC", "PAID"]),
    batchId: z.string(),
    month: z.string(),
    durationMinutes: z.coerce.number({ message: "Enter minutes" }).int().min(1, "At least 1 minute").max(600),
    totalMarks: z.string(),
    paperKey: z.string(),
    paperFileName: z.string().max(200),
    questions: z.string(),
    isPublished: z.string().transform((v) => v === "on" || v === "true"),
  })
  .superRefine((d, ctx) => {
    if (d.visibility === "PAID") {
      if (!/^[a-f0-9]{24}$/.test(d.batchId)) ctx.addIssue({ code: "custom", path: ["batchId"], message: "Choose the batch" });
      if (!isMonthKey(d.month)) ctx.addIssue({ code: "custom", path: ["month"], message: "Choose the month" });
    }
    if (d.type === "ESSAY") {
      const t = Number(d.totalMarks);
      if (!Number.isInteger(t) || t < 1 || t > 1000) ctx.addIssue({ code: "custom", path: ["totalMarks"], message: "Enter the paper's total marks" });
      if (!d.paperKey) ctx.addIssue({ code: "custom", path: ["paperKey"], message: "Upload the question paper" });
    }
  });

type Question = z.infer<typeof questionSchema>;

function sameQuestions(a: Question[], b: Question[]) {
  const norm = (qs: Question[]) => JSON.stringify(qs.map((q) => [q.questionText, q.options, q.correctOptionIndex]));
  return norm(a) === norm(b);
}

export async function saveExamAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertRole("ADMIN");
  const values = pick(form, FIELDS);
  const parsed = schema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error), values };
  const d = parsed.data;
  await connectDb();

  const existing = d.id ? await Exam.findById(d.id).lean() : null;
  if (d.id && !existing) return { error: "That exam no longer exists.", values };
  if (existing && existing.type !== d.type) return { error: "An exam's type can't change.", values };
  if (d.visibility === "PAID" && !(await Batch.exists({ _id: d.batchId }))) {
    return { fieldErrors: { batchId: "That batch no longer exists" }, values };
  }
  const attempts = existing ? await Submission.countDocuments({ examId: existing._id }) : 0;

  let questions: Question[] = [];
  if (d.type === "MCQ") {
    let raw: unknown;
    try {
      raw = JSON.parse(d.questions || "[]");
    } catch {
      return { error: "The questions could not be read. Reload and try again.", values };
    }
    const qs = z.array(z.unknown()).max(MAX_QUESTIONS).safeParse(raw);
    if (!qs.success || qs.data.length === 0) return { fieldErrors: { questions: "Add at least one question" }, values };
    for (let i = 0; i < qs.data.length; i++) {
      const q = questionSchema.safeParse(qs.data[i]);
      if (!q.success) return { fieldErrors: { questions: `Question ${i + 1} ${q.error.issues[0].message}` }, values };
      questions.push(q.data);
    }
    if (attempts > 0 && existing && !sameQuestions(existing.questions as Question[], questions)) {
      return { error: `${attempts} student(s) already sat this exam, so its questions and answers can't change. You can still edit the title, instructions and publishing.`, values };
    }
    // New pictures must be real uploads; known ones are kept as they are.
    const known = new Set((existing?.questions ?? []).map((q) => q.questionImageR2Key).filter(Boolean));
    try {
      for (const q of questions) {
        if (q.questionImageR2Key && !known.has(q.questionImageR2Key)) await verifyUpload("question-image", admin.id, q.questionImageR2Key);
      }
    } catch (error) {
      if (error instanceof UploadError) return { fieldErrors: { questions: error.message }, values };
      throw error;
    }
    questions = questions.map((q) => ({ ...q, questionImageR2Key: q.questionImageR2Key || undefined }));
  } else if (d.paperKey !== existing?.paperR2Key) {
    try {
      await verifyUpload("exam-paper", admin.id, d.paperKey);
    } catch (error) {
      if (error instanceof UploadError) return { fieldErrors: { paperKey: error.message }, values: { ...values, paperKey: "" } };
      throw error;
    }
  }

  const doc = {
    title: d.title,
    instructions: d.instructions,
    type: d.type,
    visibility: d.visibility,
    durationMinutes: d.durationMinutes,
    isPublished: d.isPublished,
    ...(d.visibility === "PAID" ? { batchId: d.batchId, month: d.month } : {}),
    ...(d.type === "MCQ"
      ? { questions, totalMarks: questions.length }
      : { paperR2Key: d.paperKey, paperFileName: d.paperFileName || "question-paper.pdf", totalMarks: Number(d.totalMarks) }),
  };

  if (existing) {
    await Exam.updateOne(
      { _id: existing._id },
      { $set: doc, ...(d.visibility === "PUBLIC" ? { $unset: { batchId: "", month: "" } } : {}) },
    );
    // Files no longer used by the exam are removed.
    const nowUsed = new Set([d.type === "ESSAY" ? d.paperKey : undefined, ...questions.map((q) => q.questionImageR2Key)].filter(Boolean));
    const before = [existing.paperR2Key, ...existing.questions.map((q) => q.questionImageR2Key)].filter((k): k is string => Boolean(k));
    await Promise.all(before.filter((k) => !nowUsed.has(k)).map((k) => storage().delete("private", k).catch(() => {})));
  } else {
    await Exam.create(doc);
  }
  revalidatePath("/admin/exams");
  redirect("/admin/exams");
}

export async function setExamPublishedAction(id: string, isPublished: boolean): Promise<void> {
  await assertRole("ADMIN");
  if (!/^[a-f0-9]{24}$/.test(id)) return;
  await connectDb();
  await Exam.updateOne({ _id: id }, { $set: { isPublished } });
  revalidatePath("/admin/exams");
}

export async function deleteExamAction(id: string): Promise<{ error?: string }> {
  await assertRole("ADMIN");
  if (!/^[a-f0-9]{24}$/.test(id)) return { error: "Not found" };
  await connectDb();
  if (await Submission.exists({ examId: id })) {
    return { error: "Students have answered this exam. Unpublish it instead of deleting." };
  }
  const exam = await Exam.findByIdAndDelete(id).lean();
  const keys = [exam?.paperR2Key, ...(exam?.questions ?? []).map((q) => q.questionImageR2Key)].filter((k): k is string => Boolean(k));
  await Promise.all(keys.map((k) => storage().delete("private", k).catch(() => {})));
  revalidatePath("/admin/exams");
  return {};
}
