import "server-only";
import { Types } from "mongoose";
import { type Cell } from "@/lib/csv";
import { getDb } from "@/lib/db/mongo";
import { connectDb } from "@/lib/db/mongoose";
import { formatMobile } from "@/lib/auth/fields";
import { monthRange } from "@/lib/months";
import { Batch } from "@/models/Batch";
import { METHOD_LABELS, Payment, type PaymentMethod } from "@/models/Payment";

export const EXPORT_HEADER = [
  "Received (Colombo)",
  "Student code",
  "Student",
  "Mobile",
  "Batch",
  "Month paid for",
  "Method",
  "Amount (LKR)",
  "Status",
  "Refunded on",
  "Reference",
  "Note",
];

const dateTime = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const fmt = (d?: Date | null) => (d ? dateTime.format(d).replace(",", "") : "");

/**
 * Payments received in `month` (by verifiedAt, like the revenue chart, D-33):
 * completed ones, refunded ones marked as such. Oldest first.
 */
export async function paymentExportRows(month: string): Promise<Cell[][]> {
  await connectDb();
  const { start, end } = monthRange(month);
  const payments = await Payment.find({ status: "COMPLETED", verifiedAt: { $gte: start, $lt: end } }).sort({ verifiedAt: 1, month: 1 }).lean();
  const studentIds = [...new Set(payments.map((p) => String(p.studentId)))].map((id) => new Types.ObjectId(id));
  const [users, batches] = await Promise.all([
    getDb()
      .collection<{ _id: Types.ObjectId; name: string; studentCode?: string; phoneNumber?: string }>("auth_user")
      .find({ _id: { $in: studentIds } }, { projection: { name: 1, studentCode: 1, phoneNumber: 1 } })
      .toArray(),
    Batch.find({}, { title: 1 }).lean(),
  ]);
  const byId = new Map(users.map((u) => [String(u._id), u]));
  const titles = new Map(batches.map((b) => [String(b._id), b.title]));
  return payments.map((p) => {
    const u = byId.get(String(p.studentId));
    return [
      fmt(p.verifiedAt),
      u?.studentCode ?? "",
      u?.name ?? "Deleted student",
      formatMobile(u?.phoneNumber) || "",
      titles.get(String(p.batchId)) ?? "Deleted batch",
      p.month,
      METHOD_LABELS[p.method as PaymentMethod] ?? p.method,
      p.amount,
      p.refundedAt ? "Refunded" : "Paid",
      fmt(p.refundedAt),
      p.payhereOrderId ?? (p.groupId ? `Group ${String(p.groupId).slice(-6)}` : ""),
      [p.notes, p.refundNote].filter(Boolean).join(" / "),
    ];
  });
}
