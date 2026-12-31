import "server-only";
import { connectDb } from "@/lib/db/mongoose";
import { Batch } from "@/models/Batch";
import { batchIdsOf, MAX_STUDENTS, type Audience } from "@/lib/audience";
import { studentHits, type StudentHit } from "@/lib/students/queries";
import { Material, type MaterialType } from "@/models/Material";

export type AdminMaterialRow = {
  id: string;
  title: string;
  type: MaterialType;
  visibility: Audience;
  /** PAID */
  batchTitles: string[];
  /** STUDENTS */
  studentCount: number;
  month: string | null;
  year: string | null;
  fileName: string | null;
  fileSize: number | null;
  hasFile: boolean;
  videoUrl: string | null;
  isPublished: boolean;
  createdAt: Date;
};

export async function listAdminMaterials(filter: { visibility?: Audience } = {}): Promise<AdminMaterialRow[]> {
  await connectDb();
  const q: Record<string, unknown> = {};
  if (filter.visibility) q.visibility = filter.visibility;
  const [docs, batches] = await Promise.all([
    Material.find(q).sort({ createdAt: -1 }).limit(300).lean(),
    Batch.find({}, { title: 1 }).lean(),
  ]);
  const titles = new Map(batches.map((b) => [String(b._id), b.title]));
  return docs.map((d) => ({
    id: String(d._id),
    title: d.title,
    type: d.type as MaterialType,
    visibility: d.visibility as Audience,
    batchTitles: batchIdsOf(d).map((id) => titles.get(id) ?? "Deleted batch"),
    studentCount: d.studentIds?.length ?? 0,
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

export type EditableMaterial = {
  id: string;
  title: string;
  description: string;
  type: MaterialType;
  year: string;
  videoUrl: string;
  fileName: string | null;
  hasFile: boolean;
  visibility: Audience;
  batchIds: string[];
  students: StudentHit[];
  month: string;
};

export async function getEditableMaterial(id: string): Promise<EditableMaterial | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  await connectDb();
  const m = await Material.findById(id).lean();
  if (!m) return null;
  return {
    id: String(m._id),
    title: m.title,
    description: m.description ?? "",
    type: m.type as MaterialType,
    year: m.year ?? "",
    videoUrl: m.videoUrl ?? "",
    fileName: m.fileName ?? null,
    hasFile: Boolean(m.r2Key),
    visibility: m.visibility as Audience,
    batchIds: batchIdsOf(m),
    students: m.studentIds?.length ? await studentHits({ ids: m.studentIds.map(String), limit: MAX_STUDENTS }) : [],
    month: m.month ?? "",
  };
}
