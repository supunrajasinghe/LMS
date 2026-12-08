import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { SUBMISSION_STATUSES } from "@/lib/exams/constants";

/**
 * One per student per exam (plan 0001 D-17). An MCQ attempt is created when
 * the student starts (IN_PROGRESS, server-held clock) and graded on submit.
 */
const submissionSchema = new Schema(
  {
    examId: { type: Schema.Types.ObjectId, ref: "Exam", required: true },
    studentId: { type: Schema.Types.ObjectId, required: true },
    status: { type: String, enum: SUBMISSION_STATUSES, required: true },
    startedAt: { type: Date },
    deadlineAt: { type: Date },
    submittedAt: { type: Date },
    mcqAnswers: {
      type: [{ _id: false, questionIndex: { type: Number, required: true }, selectedOptionIndex: { type: Number, required: true } }],
      default: [],
    },
    score: { type: Number },
    totalMarks: { type: Number },
    essayImageR2Keys: { type: [String], default: [] },
    teacherFeedback: { type: String, maxlength: 4000 },
    correctedImageR2Keys: { type: [String], default: [] },
    gradedBy: { type: Schema.Types.ObjectId },
    gradedAt: { type: Date },
  },
  { timestamps: true, collection: "submissions" },
);

submissionSchema.index({ examId: 1, studentId: 1 }, { unique: true });
submissionSchema.index({ status: 1, submittedAt: 1 });
submissionSchema.index({ studentId: 1, updatedAt: -1 });

export type SubmissionDoc = InferSchemaType<typeof submissionSchema>;
export const Submission: Model<SubmissionDoc> = models.Submission ?? model("Submission", submissionSchema);
