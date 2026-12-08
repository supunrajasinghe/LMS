import "server-only";
import { connectDb } from "@/lib/db/mongoose";
import { Batch } from "@/models/Batch";

export type BatchRow = {
  id: string;
  title: string;
  description: string;
  examYear: string;
  monthlyFee: number;
  isActive: boolean;
};

export async function listBatches({ activeOnly = false } = {}): Promise<BatchRow[]> {
  await connectDb();
  const docs = await Batch.find(activeOnly ? { isActive: true } : {}).sort({ isActive: -1, examYear: 1, title: 1 }).lean();
  return docs.map((b) => ({
    id: String(b._id),
    title: b.title,
    description: b.description ?? "",
    examYear: b.examYear,
    monthlyFee: b.monthlyFee,
    isActive: b.isActive ?? true,
  }));
}

export async function getBatch(id: string): Promise<BatchRow | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  await connectDb();
  const b = await Batch.findById(id).lean();
  return b
    ? { id: String(b._id), title: b.title, description: b.description ?? "", examYear: b.examYear, monthlyFee: b.monthlyFee, isActive: b.isActive ?? true }
    : null;
}
