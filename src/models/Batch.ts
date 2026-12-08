import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const batchSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: "", maxlength: 2000 },
    examYear: { type: String, required: true, match: /^\d{4}$/ },
    /** LKR rupees, integer (plan 0001 D-11). */
    monthlyFee: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: "batches" },
);

batchSchema.index({ isActive: 1, examYear: 1 });

export type BatchDoc = InferSchemaType<typeof batchSchema>;
export const Batch: Model<BatchDoc> = models.Batch ?? model("Batch", batchSchema);
