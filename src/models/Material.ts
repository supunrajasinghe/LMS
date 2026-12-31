import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

import { AUDIENCES } from "@/lib/audience";
import { MATERIAL_TYPES } from "@/lib/materials/constants";

export * from "@/lib/materials/constants";

const paidOnly = function (this: { visibility?: string }) {
  return this.visibility === "PAID";
};

const materialSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: "", maxlength: 2000 },
    type: { type: String, enum: MATERIAL_TYPES, required: true },
    visibility: { type: String, enum: AUDIENCES, required: true },
    /** PAID: the first batch, and all of them (D-49). Older items have only `batchId`; read them with batchIdsOf(). */
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: paidOnly },
    batchIds: { type: [Schema.Types.ObjectId], default: undefined },
    /** PAID: the month whose card unlocks it. */
    month: { type: String, match: /^\d{4}-(0[1-9]|1[0-2])$/, required: paidOnly },
    /** STUDENTS: who the teacher chose. They need no card. */
    studentIds: { type: [Schema.Types.ObjectId], default: undefined },
    /** Exam year the paper is for (filter on public pages), e.g. "2024". */
    year: { type: String, match: /^\d{4}$/ },
    /** Public bucket when PUBLIC, private bucket otherwise. */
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
materialSchema.index({ batchIds: 1, month: 1 });
materialSchema.index({ studentIds: 1 });
materialSchema.index({ title: "text", description: "text" });

export type MaterialDoc = InferSchemaType<typeof materialSchema>;
export const Material: Model<MaterialDoc> = models.Material ?? model("Material", materialSchema);
