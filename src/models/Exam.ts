import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { AUDIENCES } from "@/lib/audience";
import { EXAM_TYPES } from "@/lib/exams/constants";
import { SHEET_KINDS, WRITING_SPACES } from "@/lib/exams/sheet";

const paidOnly = function (this: { visibility?: string }) {
  return this.visibility === "PAID";
};

const questionSchema = new Schema(
  {
    /** Empty when the question is only a picture. */
    questionText: { type: String, default: "", maxlength: 4000 },
    questionImageR2Key: { type: String },
    options: { type: [String], default: [] },
    /** One answer, several or written (plan 0001 D-42); none = one answer. */
    kind: { type: String, enum: SHEET_KINDS, default: "SINGLE" },
    /** The right option of a one-answer question; `correctOptions` is for several answers. */
    correctOptionIndex: { type: Number, min: 0 },
    correctOptions: { type: [Number], default: undefined },
    marks: { type: Number, default: 1, min: 0.5, max: 100 },
    explanation: { type: String, default: "", maxlength: 4000 },
  },
  { _id: false },
);

/** One line of an answer sheet (plan 0001 D-38). An empty `correct` = key not entered yet. */
const sheetQuestionSchema = new Schema(
  {
    kind: { type: String, enum: SHEET_KINDS, required: true },
    optionCount: { type: Number, required: true, min: 0, max: 6 },
    marks: { type: Number, required: true, min: 0.5, max: 100 },
    correct: { type: [Number], default: [] },
    modelAnswer: { type: String, default: "", maxlength: 1000 },
    /** Written questions: the size of the writing space (D-43). */
    space: { type: String, enum: WRITING_SPACES },
  },
  { _id: false },
);

const examSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    instructions: { type: String, default: "", maxlength: 4000 },
    type: { type: String, enum: EXAM_TYPES, required: true },
    visibility: { type: String, enum: AUDIENCES, required: true },
    /** PAID: the first batch, and all of them (D-48). Older papers have only `batchId`; read them with batchIdsOf(). */
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: paidOnly },
    batchIds: { type: [Schema.Types.ObjectId], default: undefined },
    /** STUDENTS: who the teacher chose. They need no card. */
    studentIds: { type: [Schema.Types.ObjectId], default: undefined },
    month: { type: String, match: /^\d{4}-(0[1-9]|1[0-2])$/, required: paidOnly },
    /** MCQ: the timer. Essay: guidance shown to the student (no timer). */
    durationMinutes: { type: Number, required: true, min: 1, max: 600 },
    /** Essay question paper (private bucket). */
    paperR2Key: { type: String },
    paperFileName: { type: String },
    /** Essay: marks the teacher grades out of. MCQ and answer sheet: the sum of the questions. */
    totalMarks: { type: Number, min: 1, max: 1000 },
    questions: { type: [questionSchema], default: [] },
    /** Answer sheet only (D-38). */
    sheet: { type: [sheetQuestionSchema], default: [] },
    /** Named parts of an answer sheet: each runs from question index `start` to the next (D-43). */
    sheetSections: { type: [{ _id: false, title: { type: String, required: true, maxlength: 100 }, start: { type: Number, required: true, min: 0 } }], default: [] },
    /** Always set on an answer sheet, optional on an MCQ paper (D-39, D-42). */
    opensAt: { type: Date },
    closesAt: { type: Date },
    /** The opening and closing time that students were already notified about (D-46). */
    openNoticeFor: { type: Date },
    resultsNoticeFor: { type: Date },
    isPublished: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "exams" },
);

examSchema.index({ isPublished: 1, visibility: 1, createdAt: -1 });
examSchema.index({ batchId: 1, month: 1 });
examSchema.index({ batchIds: 1, month: 1 });
examSchema.index({ studentIds: 1 });

export type ExamDoc = InferSchemaType<typeof examSchema>;
export const Exam: Model<ExamDoc> = models.Exam ?? model("Exam", examSchema);
