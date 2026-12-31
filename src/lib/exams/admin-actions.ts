"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertRole } from "@/lib/auth/session";
import { connectDb } from "@/lib/db/mongoose";
import { fieldErrorsOf, pick, type ActionState } from "@/lib/forms/state";
import { fromDateTimeInput, isMonthKey } from "@/lib/months";
import { storage } from "@/lib/storage";
import { UploadError, verifyUpload } from "@/lib/uploads/server";
import { Batch } from "@/models/Batch";
import { Exam } from "@/models/Exam";
import { Submission } from "@/models/Submission";
import { listStudents } from "@/lib/students/queries";
import { EXAM_TYPES, EXAM_VISIBILITIES, MAX_EXAM_BATCHES, MAX_EXAM_STUDENTS, MAX_OPTIONS, MAX_QUESTIONS, MIN_OPTIONS } from "./constants";
import { MAX_SECTIONS, MAX_SHEET_QUESTIONS, SHEET_KINDS, WRITING_SPACES, questionLine, sameLayout, sheetTotal, type SheetQuestion, type SheetSection } from "./sheet";
import { applyExamChanges, linesOf } from "./attempts";

const FIELDS = ["id", "title", "instructions", "type", "visibility", "batchIds", "studentIds", "month", "durationMinutes", "totalMarks", "paperKey", "paperFileName", "questions", "sheet", "sections", "opensAt", "closesAt", "isPublished"] as const;

const marksSchema = z.number({ message: "needs its marks" }).min(0.5, "needs its marks").max(100, "can have at most 100 marks").multipleOf(0.5, "can only use whole or half marks");
const correctSchema = z.array(z.number().int().min(0)).transform((c) => [...new Set(c)].sort((a, b) => a - b));

/** One MCQ question from the form, turned into what the exam stores (D-42). */
const questionSchema = z
  .object({
    questionText: z.string().trim().max(4000),
    questionImageR2Key: z.string().optional().nullable(),
    kind: z.enum(SHEET_KINDS),
    options: z.array(z.string().trim().max(1000)).max(MAX_OPTIONS),
    correct: correctSchema,
    marks: marksSchema,
    explanation: z.string().trim().max(4000).default(""),
  })
  .superRefine((q, ctx) => {
    if (!q.questionText && !q.questionImageR2Key) ctx.addIssue({ code: "custom", message: "has no question text or picture" });
    if (q.kind === "WRITTEN") return;
    if (q.options.length < MIN_OPTIONS) ctx.addIssue({ code: "custom", message: "needs at least two options" });
    if (q.options.some((o) => !o)) ctx.addIssue({ code: "custom", message: "has an empty option" });
    if (q.correct.length === 0 || q.correct.some((c) => c >= q.options.length)) ctx.addIssue({ code: "custom", message: "needs a correct answer" });
    if (q.kind === "SINGLE" && q.correct.length > 1) ctx.addIssue({ code: "custom", message: "can have only one right answer" });
  })
  .transform(({ correct, options, ...q }) => ({
    ...q,
    options: q.kind === "WRITTEN" ? [] : options,
    ...(q.kind === "SINGLE" ? { correctOptionIndex: correct[0] } : q.kind === "MULTI" ? { correctOptions: correct } : {}),
  }));

const sheetQuestionSchema = z
  .object({
    kind: z.enum(SHEET_KINDS),
    optionCount: z.number().int().max(MAX_OPTIONS),
    marks: marksSchema,
    correct: correctSchema,
    modelAnswer: z.string().trim().max(1000, "has a model answer that is too long").default(""),
    space: z.enum(WRITING_SPACES).default("SHORT"),
  })
  .superRefine((q, ctx) => {
    if (q.kind === "WRITTEN") return;
    if (q.optionCount < MIN_OPTIONS) ctx.addIssue({ code: "custom", message: "needs at least two options" });
    if (q.correct.some((c) => c >= q.optionCount)) ctx.addIssue({ code: "custom", message: "has a right answer that isn't an option" });
    if (q.kind === "SINGLE" && q.correct.length > 1) ctx.addIssue({ code: "custom", message: "can have only one right answer" });
  })
  .transform(({ space, ...q }): SheetQuestion => (q.kind === "WRITTEN" ? { ...q, optionCount: 0, correct: [], space } : { ...q, modelAnswer: "" }));

/** Sections as typed: a name and the number of their first question. Returns an error text when they don't fit. */
function readSections(json: string, questionCount: number): SheetSection[] | string {
  let raw: unknown = null;
  try {
    raw = JSON.parse(json || "[]");
  } catch {}
  const parsed = z.array(z.object({ title: z.string().trim().max(100), from: z.string().trim() })).max(MAX_SECTIONS).safeParse(raw);
  if (!parsed.success) return `Use at most ${MAX_SECTIONS} sections, with short names`;
  const seen = new Map<number, string>();
  for (const { title, from } of parsed.data) {
    if (!title) return "Give every section a name";
    const n = Number(from);
    if (!from || !Number.isInteger(n) || n < 1 || n > questionCount) return `“${title}” must start at a question from 1 to ${questionCount}`;
    if (seen.has(n)) return `“${seen.get(n)}” and “${title}” both start at question ${n}`;
    seen.set(n, title);
  }
  return [...seen].map(([n, title]) => ({ title, start: n - 1 })).sort((a, b) => a.start - b.start);
}

/** Ids joined with commas, from a hidden field. */
const idsSchema = z.string().transform((v) => [...new Set(v.split(",").filter((id) => /^[a-f0-9]{24}$/.test(id)))]);

const schema = z
  .object({
    id: z.string(),
    title: z.string().trim().min(3, "Give the exam a title").max(200),
    instructions: z.string().trim().max(4000),
    type: z.enum(EXAM_TYPES),
    visibility: z.enum(EXAM_VISIBILITIES),
    batchIds: idsSchema,
    studentIds: idsSchema,
    month: z.string(),
    durationMinutes: z.coerce.number({ message: "Enter minutes" }).int().min(1, "At least 1 minute").max(600),
    totalMarks: z.string(),
    paperKey: z.string(),
    paperFileName: z.string().max(200),
    questions: z.string(),
    sheet: z.string(),
    sections: z.string(),
    opensAt: z.string(),
    closesAt: z.string(),
    isPublished: z.string().transform((v) => v === "on" || v === "true"),
  })
  .superRefine((d, ctx) => {
    if (d.visibility === "PAID") {
      if (d.batchIds.length === 0) ctx.addIssue({ code: "custom", path: ["batchIds"], message: "Choose at least one batch" });
      if (d.batchIds.length > MAX_EXAM_BATCHES) ctx.addIssue({ code: "custom", path: ["batchIds"], message: `Choose at most ${MAX_EXAM_BATCHES} batches` });
      if (!isMonthKey(d.month)) ctx.addIssue({ code: "custom", path: ["month"], message: "Choose the month" });
    }
    if (d.visibility === "STUDENTS") {
      if (d.studentIds.length === 0) ctx.addIssue({ code: "custom", path: ["studentIds"], message: "Choose at least one student" });
      if (d.studentIds.length > MAX_EXAM_STUDENTS) ctx.addIssue({ code: "custom", path: ["studentIds"], message: `Choose at most ${MAX_EXAM_STUDENTS} students` });
    }
    // An answer sheet always has its times; an MCQ paper may have both or neither.
    if (d.type === "SHEET" || (d.type === "MCQ" && (d.opensAt || d.closesAt))) {
      const opens = fromDateTimeInput(d.opensAt);
      const closes = fromDateTimeInput(d.closesAt);
      if (!opens) ctx.addIssue({ code: "custom", path: ["opensAt"], message: "Choose the date and time it opens" });
      if (!closes) ctx.addIssue({ code: "custom", path: ["closesAt"], message: "Choose the date and time it closes" });
      if (opens && closes) {
        if (closes <= opens) ctx.addIssue({ code: "custom", path: ["closesAt"], message: "It must close after it opens" });
        else if (closes.getTime() - opens.getTime() < d.durationMinutes * 60_000) {
          ctx.addIssue({ code: "custom", path: ["closesAt"], message: "It is open for less than the time limit" });
        }
      }
    }
    if (d.type === "ESSAY") {
      const t = Number(d.totalMarks);
      if (!Number.isInteger(t) || t < 1 || t > 1000) ctx.addIssue({ code: "custom", path: ["totalMarks"], message: "Enter the paper's total marks" });
      if (!d.paperKey) ctx.addIssue({ code: "custom", path: ["paperKey"], message: "Upload the question paper" });
    }
  });

type Question = z.infer<typeof questionSchema>;

type StoredQuestion = Parameters<typeof questionLine>[0] & { questionText: string };

/** Same text, options, key and marks (pictures and explanations may still change). */
function sameQuestions(a: StoredQuestion[], b: StoredQuestion[]) {
  const norm = (qs: StoredQuestion[]) =>
    JSON.stringify(qs.map((q) => {
      const { kind, correct, marks } = questionLine(q);
      return [q.questionText, q.options, kind, correct, marks];
    }));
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
  if (d.visibility === "PAID" && (await Batch.countDocuments({ _id: { $in: d.batchIds } })) !== d.batchIds.length) {
    return { fieldErrors: { batchIds: "One of these batches no longer exists. Reload and choose again." }, values };
  }
  if (d.visibility === "STUDENTS" && (await listStudents({ ids: d.studentIds, limit: MAX_EXAM_STUDENTS })).length !== d.studentIds.length) {
    return { fieldErrors: { studentIds: "One of these students no longer exists. Reload and choose again." }, values };
  }
  const attempts = existing ? await Submission.countDocuments({ examId: existing._id }) : 0;

  let questions: Question[] = [];
  const sheet: SheetQuestion[] = [];
  let sheetSections: SheetSection[] = [];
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
    if (attempts > 0 && existing && !sameQuestions(existing.questions, questions)) {
      return { error: `${attempts} student(s) already sat this exam, so its questions and answers can't change. You can still edit the title, instructions and publishing.`, values };
    }
    const total = sheetTotal(questions);
    if (total < 1 || total > 1000) return { fieldErrors: { questions: "The marks must add up to between 1 and 1000" }, values };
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
  } else if (d.type === "SHEET") {
    let raw: unknown = null;
    try {
      raw = JSON.parse(d.sheet || "[]");
    } catch {}
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_SHEET_QUESTIONS) {
      return { fieldErrors: { sheet: `Enter 1 to ${MAX_SHEET_QUESTIONS} questions` }, values };
    }
    for (let i = 0; i < raw.length; i++) {
      const q = sheetQuestionSchema.safeParse(raw[i]);
      if (!q.success) return { fieldErrors: { sheet: `Question ${i + 1} ${q.error.issues[0].message}` }, values };
      sheet.push(q.data);
    }
    const total = sheetTotal(sheet);
    if (total < 1 || total > 1000) return { fieldErrors: { sheet: "The marks must add up to between 1 and 1000" }, values };
    const sections = readSections(d.sections, sheet.length);
    if (typeof sections === "string") return { fieldErrors: { sections }, values };
    sheetSections = sections;
    if (attempts > 0 && existing && !sameLayout(linesOf(existing), sheet)) {
      return { error: `${attempts} student(s) already opened this paper, so its number of questions, kinds, options and marks can't change. You can still edit the answer key, the times and the title.`, values };
    }
  } else if (d.paperKey !== existing?.paperR2Key) {
    try {
      await verifyUpload("exam-paper", admin.id, d.paperKey);
    } catch (error) {
      if (error instanceof UploadError) return { fieldErrors: { paperKey: error.message }, values: { ...values, paperKey: "" } };
      throw error;
    }
  }

  const times = d.type !== "ESSAY" && d.opensAt ? { opensAt: fromDateTimeInput(d.opensAt)!, closesAt: fromDateTimeInput(d.closesAt)! } : null;
  const doc = {
    title: d.title,
    instructions: d.instructions,
    type: d.type,
    visibility: d.visibility,
    durationMinutes: d.durationMinutes,
    isPublished: d.isPublished,
    ...(d.visibility === "PAID" ? { batchId: d.batchIds[0], batchIds: d.batchIds, month: d.month } : {}),
    ...(d.visibility === "STUDENTS" ? { studentIds: d.studentIds } : {}),
    ...(d.type === "MCQ"
      ? { questions, totalMarks: sheetTotal(questions) }
      : d.type === "SHEET"
        ? { sheet, sheetSections, totalMarks: sheetTotal(sheet) }
      : { paperR2Key: d.paperKey, paperFileName: d.paperFileName || "question-paper.pdf", totalMarks: Number(d.totalMarks) }),
    ...times,
  };
  const unset = { 
    ...(d.visibility === "PAID" ? {} : { batchId: "", batchIds: "", month: "" }),
    ...(d.visibility === "STUDENTS" ? {} : { studentIds: "" }),
    ...(times ? {} : { opensAt: "", closesAt: "" }),
  };

  if (existing) {
    await Exam.updateOne(
      { _id: existing._id },
      { $set: doc, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
    );
    if (d.type !== "ESSAY" && attempts > 0) await applyExamChanges(String(existing._id));
    // Files no longer used by the exam are removed.
    const nowUsed = new Set([d.type === "ESSAY" ? d.paperKey : undefined, ...questions.map((q) => q.questionImageR2Key)].filter(Boolean));
    const before = [existing.paperR2Key, ...existing.questions.map((q) => q.questionImageR2Key)].filter((k): k is string => Boolean(k));
    await Promise.all(before.filter((k) => !nowUsed.has(k)).map((k) => storage().delete("private", k).catch(() => {})));
  } else {
    await Exam.create(doc);
  }
  // New times or a new answer key change what students see (D-41).
  if (d.type !== "ESSAY" && attempts > 0) revalidatePath("/dashboard", "layout");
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
