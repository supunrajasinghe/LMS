import "server-only";
import { Types } from "mongoose";
import type { GivenMaterials } from "@/lib/api/types";
import { inBatches } from "@/lib/audience-server";
import { connectDb } from "@/lib/db/mongoose";
import { currentMonth } from "@/lib/months";
import { Batch } from "@/models/Batch";
import { Material, type MaterialDoc, type MaterialType } from "@/models/Material";
import { StudentCard, type CardStatus } from "@/models/StudentCard";

export type MonthTile = { month: string; status: CardStatus | "LOCKED"; items: number };
export type ClassBatch = { id: string; title: string; examYear: string; monthlyFee: number; mine: boolean; months: MonthTile[] };

/**
 * The student's batches with a tile per month: months that have content,
 * months the student has a card for, and the current month.
 */
export async function studentClasses(studentId: string, examYear: string | null | undefined): Promise<ClassBatch[]> {
  await connectDb();
  const sid = new Types.ObjectId(studentId);
  const [batches, cards, counts] = await Promise.all([
    Batch.find({ isActive: true }).sort({ examYear: 1, title: 1 }).lean(),
    StudentCard.find({ studentId: sid }).lean(),
    Material.aggregate<{ _id: { batchId: Types.ObjectId; month: string }; n: number }>([
      { $match: { visibility: "PAID", isPublished: true } },
      // Every batch of the item; older ones have only `batchId`.
      { $set: { batchId: { $ifNull: ["$batchIds", ["$batchId"]] } } },
      { $unwind: "$batchId" },
      { $group: { _id: { batchId: "$batchId", month: "$month" }, n: { $sum: 1 } } },
    ]),
  ]);
  const now = currentMonth();
  // Batches the student paid for even if since deactivated.
  const cardBatchIds = new Set(cards.map((c) => String(c.batchId)));
  const extra = await Batch.find({ _id: { $in: [...cardBatchIds].filter((id) => !batches.some((b) => String(b._id) === id)) } }).lean();

  return [...batches, ...extra]
    .map((b) => {
      const id = String(b._id);
      const myCards = cards.filter((c) => String(c.batchId) === id);
      const counted = counts.filter((c) => String(c._id.batchId) === id);
      const months = new Set<string>([now, ...myCards.map((c) => c.month), ...counted.map((c) => c._id.month)]);
      const tiles: MonthTile[] = [...months]
        .sort((a, b) => b.localeCompare(a))
        .slice(0, 12)
        .map((m) => ({
          month: m,
          status: (myCards.find((c) => c.month === m)?.status as CardStatus | undefined) ?? "LOCKED",
          items: counted.find((c) => c._id.month === m)?.n ?? 0,
        }));
      return {
        id,
        title: b.title,
        examYear: b.examYear,
        monthlyFee: b.monthlyFee,
        mine: myCards.length > 0 || b.examYear === examYear,
        months: tiles,
      };
    })
    .sort((a, b) => Number(b.mine) - Number(a.mine));
}

export type MonthMaterial = {
  id: string;
  title: string;
  description: string;
  type: MaterialType;
  fileName: string | null;
  fileSize: number | null;
  hasFile: boolean;
  videoUrl: string | null;
};

const toMonthMaterial = (d: Omit<MaterialDoc, "createdAt" | "updatedAt"> & { _id: Types.ObjectId }): MonthMaterial => ({
  id: String(d._id),
  title: d.title,
  description: d.description ?? "",
  type: d.type as MaterialType,
  fileName: d.fileName ?? null,
  fileSize: d.fileSize ?? null,
  hasFile: Boolean(d.r2Key),
  videoUrl: d.videoUrl ?? null,
});

const ofMonth = (batchId: string, month: string) => ({ isPublished: true, month, $or: inBatches([batchId]) });

/** Paid, published materials of one batch + month. Callers check the card first. */
export async function monthMaterials(batchId: string, month: string): Promise<MonthMaterial[]> {
  await connectDb();
  const docs = await Material.find(ofMonth(batchId, month), { studentIds: 0 }).sort({ type: 1, createdAt: 1 }).lean();
  return docs.map(toMonthMaterial);
}

export async function countMonthMaterials(batchId: string, month: string): Promise<number> {
  await connectDb();
  return Material.countDocuments(ofMonth(batchId, month));
}

/** Tutes and lessons the teacher gave this student by name, newest first (D-49). */
export async function givenMaterials(studentId: string): Promise<MonthMaterial[]> {
  await connectDb();
  const docs = await Material.find({ visibility: "STUDENTS", isPublished: true, studentIds: new Types.ObjectId(studentId) }, { studentIds: 0 })
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  return docs.map(toMonthMaterial);
}

/** The same lists as the app gets them. */
export const lessonsAndFiles = (items: MonthMaterial[]): GivenMaterials => ({
  lessons: items.filter((m) => m.type === "VIDEO").map(({ id, title, description, videoUrl }) => ({ id, title, description, videoUrl })),
  files: items.filter((m) => m.type !== "VIDEO").map(({ id, title, type, fileSize, hasFile }) => ({ id, title, type, fileSize, hasFile })),
});

export async function studentCardStats(studentId: string, month: string) {
  await connectDb();
  const sid = new Types.ObjectId(studentId);
  const [batches, activeThisMonth] = await Promise.all([
    StudentCard.distinct("batchId", { studentId: sid, status: "ACTIVE" }),
    StudentCard.countDocuments({ studentId: sid, status: "ACTIVE", month }),
  ]);
  return { enrolledBatches: batches.length, activeThisMonth };
}
