import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

export const PAYMENT_METHODS = ["BANK_SLIP", "CASH", "PAYHERE"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_STATUSES = ["PENDING", "COMPLETED", "REJECTED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const METHOD_LABELS = {
  BANK_SLIP: "Bank slip",
  CASH: "Cash",
  PAYHERE: "Online (PayHere)",
} as const satisfies Record<PaymentMethod, string>;

const paymentSchema = new Schema(
  {
    studentId: { type: Schema.Types.ObjectId, required: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true },
    month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    /** LKR rupees (D-11), the batch fee at the time of payment. */
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    status: { type: String, enum: PAYMENT_STATUSES, required: true },
    slipR2Key: { type: String },
    /** Set on every payment of a multi-month payment (D-29): one row per month, same groupId. */
    groupId: { type: Schema.Types.ObjectId },
    /** PayHere (D-19): our order id, PayHere's payment id and the last notify status_code. */
    payhereOrderId: { type: String },
    payherePaymentId: { type: String },
    payhereStatus: { type: Number },
    verifiedBy: { type: Schema.Types.ObjectId },
    verifiedAt: { type: Date },
    notes: { type: String, maxlength: 500 },
    rejectionReason: { type: String, maxlength: 300 },
    /** Money given back (D-22): the payment stays COMPLETED but leaves revenue and its card is revoked. */
    refundedAt: { type: Date },
    refundedBy: { type: Schema.Types.ObjectId },
    refundNote: { type: String, maxlength: 300 },
  },
  { timestamps: true, collection: "payments" },
);

paymentSchema.index({ status: 1, method: 1, createdAt: 1 });
paymentSchema.index({ studentId: 1, createdAt: -1 });
paymentSchema.index({ status: 1, verifiedAt: -1 });
paymentSchema.index({ groupId: 1 }, { partialFilterExpression: { groupId: { $type: "objectId" } } });
paymentSchema.index({ payhereOrderId: 1 }, { unique: true, partialFilterExpression: { payhereOrderId: { $type: "string" } } });

export type PaymentDoc = InferSchemaType<typeof paymentSchema>;
export const Payment: Model<PaymentDoc> = models.Payment ?? model("Payment", paymentSchema);
