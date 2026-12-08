import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { EXAM_TYPES } from "@/lib/exams/constants";
import { VISIBILITIES } from "@/lib/materials/constants";

const paidOnly = function (this: { visibility?: string }) {
  return this.visibility === "PAID";
};

const questionSchema = new Schema(
  {
    questionText: { type: String, required: true, maxlength: 4000 },
    questionImageR2Key: { type: String },
    options: { type: [String], required: true },
    correctOptionIndex: { type: Number, required: true, min: 0 },
    explanation: { type: String, default: "", maxlength: 4000 },
  },
  { _id: false },
);

const examSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    instructions: { type: String, default: "", maxlength: 4000 },
    type: { type: String, enum: EXAM_TYPES, required: true },
    visibility: { type: String, enum: VISIBILITIES, required: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: paidOnly },
    month: { type: String, match: /^\d{4}-(0[1-9]|1[0-2])$/, required: paidOnly },
    /** MCQ: the timer. Essay: guidance shown to the student (no timer). */
    durationMinutes: { type: Number, required: true, min: 1, max: 600 },
    /** Essay question paper (private bucket). */
    paperR2Key: { type: String },
    paperFileName: { type: String },
    /** Essay: marks the teacher grades out of. MCQ: one mark per question. */
    totalMarks: { type: Number, min: 1, max: 1000 },
    questions: { type: [questionSchema], default: [] },
    isPublished: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "exams" },
);

examSchema.index({ isPublished: 1, visibility: 1, createdAt: -1 });
examSchema.index({ batchId: 1, month: 1 });

export type ExamDoc = InferSchemaType<typeof examSchema>;
export const Exam: Model<ExamDoc> = models.Exam ?? model("Exam", examSchema);
