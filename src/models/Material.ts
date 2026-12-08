import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

export const MATERIAL_TYPES = ["TUTE", "PAST_PAPER", "MODEL_PAPER", "SYLLABUS", "VIDEO"] as const;
export type MaterialType = (typeof MATERIAL_TYPES)[number];
export const VISIBILITIES = ["PUBLIC", "PAID"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const MATERIAL_TYPE_LABELS: Record<MaterialType, string> = {
  TUTE: "Notes & tutes",
  PAST_PAPER: "Past papers",
  MODEL_PAPER: "Model papers",
  SYLLABUS: "Syllabus",
  VIDEO: "Videos",
};

const paidOnly = function (this: { visibility?: string }) {
  return this.visibility === "PAID";
};

const materialSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: "", maxlength: 2000 },
    type: { type: String, enum: MATERIAL_TYPES, required: true },
    visibility: { type: String, enum: VISIBILITIES, required: true },
    /** Required when PAID: the batch + month whose card unlocks it. */
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: paidOnly },
    month: { type: String, match: /^\d{4}-(0[1-9]|1[0-2])$/, required: paidOnly },
    /** Exam year the paper is for (filter on public pages), e.g. "2024". */
    year: { type: String, match: /^\d{4}$/ },
    /** Public bucket when PUBLIC, private bucket when PAID. */
    r2Key: { type: String },
    fileName: { type: String },
    fileSize: { type: Number },
    contentType: { type: String },
    videoUrl: { type: String },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true, collection: "materials" },
);

materialSchema.index({ visibility: 1, isPublished: 1, type: 1, createdAt: -1 });
materialSchema.index({ batchId: 1, month: 1 });
materialSchema.index({ title: "text", description: "text" });

export type MaterialDoc = InferSchemaType<typeof materialSchema>;
export const Material: Model<MaterialDoc> = models.Material ?? model("Material", materialSchema);
