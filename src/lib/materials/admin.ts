import "server-only";
import { connectDb } from "@/lib/db/mongoose";
import { Batch } from "@/models/Batch";
import { Material, type MaterialType, type Visibility } from "@/models/Material";

export type AdminMaterialRow = {
  id: string;
  title: string;
  type: MaterialType;
  visibility: Visibility;
  batchTitle: string | null;
  month: string | null;
  year: string | null;
  fileName: string | null;
  fileSize: number | null;
  hasFile: boolean;
  videoUrl: string | null;
  isPublished: boolean;
  createdAt: Date;
};

export async function listAdminMaterials(filter: { visibility?: Visibility; batchId?: string } = {}): Promise<AdminMaterialRow[]> {
  await connectDb();
  const q: Record<string, unknown> = {};
  if (filter.visibility) q.visibility = filter.visibility;
  if (filter.batchId && /^[a-f0-9]{24}$/.test(filter.batchId)) q.batchId = filter.batchId;
  const [docs, batches] = await Promise.all([
    Material.find(q).sort({ createdAt: -1 }).limit(300).lean(),
    Batch.find({}, { title: 1 }).lean(),
  ]);
  const titles = new Map(batches.map((b) => [String(b._id), b.title]));
  return docs.map((d) => ({
    id: String(d._id),
    title: d.title,
    type: d.type as MaterialType,
    visibility: d.visibility as Visibility,
    batchTitle: d.batchId ? (titles.get(String(d.batchId)) ?? "Deleted batch") : null,
    month: d.month ?? null,
    year: d.year ?? null,
    fileName: d.fileName ?? null,
    fileSize: d.fileSize ?? null,
    hasFile: Boolean(d.r2Key),
    videoUrl: d.videoUrl ?? null,
    isPublished: d.isPublished ?? true,
    createdAt: d.createdAt as Date,
  }));
}
