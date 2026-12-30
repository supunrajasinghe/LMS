import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * A phone that wants notifications (plan 0001 D-46). It belongs to one
 * sign-in: when that session ends, by log-out, a new password or age, the
 * phone gets nothing more.
 */
const deviceSchema = new Schema(
  {
    token: { type: String, required: true, unique: true, maxlength: 200 },
    studentId: { type: Schema.Types.ObjectId, required: true, index: true },
    sessionId: { type: Schema.Types.ObjectId, required: true, index: true },
    lang: { type: String, enum: ["en", "si"], default: "en" },
  },
  { timestamps: true, collection: "devices" },
);

export type DeviceDoc = InferSchemaType<typeof deviceSchema>;
export const Device: Model<DeviceDoc> = models.Device ?? model("Device", deviceSchema);
