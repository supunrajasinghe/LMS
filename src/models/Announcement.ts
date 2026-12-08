import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/** A notice from the teacher to one batch or to every student (plan 0001 D-32). */
const announcementSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    body: { type: String, required: true, trim: true, maxlength: 1000 },
    /** null = every student. */
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", default: null },
    expiresAt: { type: Date, required: true },
    createdBy: { type: Schema.Types.ObjectId, required: true },
    /** SMS broadcast, if asked for: how many it went to, filled in once sending finishes. */
    sms: {
      requested: { type: Boolean, default: false },
      recipients: { type: Number, default: 0 },
      sent: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      finishedAt: { type: Date },
    },
  },
  { timestamps: true, collection: "announcements" },
);

announcementSchema.index({ expiresAt: -1, batchId: 1 });

export type AnnouncementDoc = InferSchemaType<typeof announcementSchema>;
export const Announcement: Model<AnnouncementDoc> = models.Announcement ?? model("Announcement", announcementSchema);
