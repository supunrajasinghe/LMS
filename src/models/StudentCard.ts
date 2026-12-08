import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

export const CARD_STATUSES = ["ACTIVE", "PENDING", "EXPIRED"] as const;
export type CardStatus = (typeof CARD_STATUSES)[number];

/**
 * Monthly access for one student in one batch. ACTIVE unlocks the month's
 * paid content (spec §5); PENDING = a slip is waiting; EXPIRED = revoked.
 * A paid month stays ACTIVE after the month ends (plan 0001 D-14).
 */
const studentCardSchema = new Schema(
  {
    studentId: { type: Schema.Types.ObjectId, required: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true },
    month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    status: { type: String, enum: CARD_STATUSES, required: true },
    paymentId: { type: Schema.Types.ObjectId, ref: "Payment" },
    activatedAt: { type: Date },
    /** Teacher revoked access (D-22); cleared when restored. */
    revokedAt: { type: Date },
    revokedBy: { type: Schema.Types.ObjectId },
    revokeNote: { type: String, maxlength: 300 },
  },
  { timestamps: true, collection: "student_cards" },
);

studentCardSchema.index({ studentId: 1, batchId: 1, month: 1 }, { unique: true });
studentCardSchema.index({ month: 1, status: 1 });

export type StudentCardDoc = InferSchemaType<typeof studentCardSchema>;
export const StudentCard: Model<StudentCardDoc> =
  models.StudentCard ?? model("StudentCard", studentCardSchema);
