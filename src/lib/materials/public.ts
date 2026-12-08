import "server-only";
import { connectDb } from "@/lib/db/mongoose";
import { Material, MATERIAL_TYPES, type MaterialType } from "@/models/Material";

export type PublicMaterial = {
  id: string;
  title: string;
  description: string;
  type: MaterialType;
  year: string | null;
  fileUrl: string | null;
  fileSize: number | null;
  videoUrl: string | null;
  createdAt: string;
};

/** Public bucket URL for a key, or null until R2 is configured (Phase 2). */
export function publicFileUrl(key: string | null | undefined): string | null {
  const base = process.env.R2_PUBLIC_BASE_URL;
  if (!key || !base) return null;
  return `${base.replace(/\/$/, "")}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

export function parseMaterialType(value: unknown): MaterialType | undefined {
  return MATERIAL_TYPES.includes(value as MaterialType) ? (value as MaterialType) : undefined;
}

export type PublicMaterialQuery = {
  type?: MaterialType;
  year?: string;
  q?: string;
  limit?: number;
};

/**
 * Free materials for the public pages. Only `visibility: PUBLIC` and
 * published: paid items never leave the server here. An unreachable
 * database shows an empty list instead of failing the page.
 */
export async function listPublicMaterials(query: PublicMaterialQuery = {}): Promise<PublicMaterial[]> {
  const filter: Record<string, unknown> = { visibility: "PUBLIC", isPublished: true };
  if (query.type) filter.type = query.type;
  if (query.year && /^\d{4}$/.test(query.year)) filter.year = query.year;
  const q = query.q?.trim();
  if (q) {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 80);
    filter.$or = [{ title: { $regex: escaped, $options: "i" } }, { description: { $regex: escaped, $options: "i" } }];
  }
  try {
    await connectDb();
    const docs = await Material.find(filter)
      .sort({ createdAt: -1 })
      .limit(query.limit ?? 60)
      .lean();
    return docs.map((d) => ({
      id: String(d._id),
      title: d.title,
      description: d.description ?? "",
      type: d.type as MaterialType,
      year: d.year ?? null,
      fileUrl: publicFileUrl(d.r2Key),
      fileSize: d.fileSize ?? null,
      videoUrl: d.videoUrl ?? null,
      createdAt: (d.createdAt as Date).toISOString(),
    }));
  } catch (error) {
    console.error("[materials] listPublicMaterials failed:", error);
    return [];
  }
}

/** Years that have public materials, newest first (for the filter). */
export async function listPublicMaterialYears(): Promise<string[]> {
  try {
    await connectDb();
    const years = await Material.distinct("year", { visibility: "PUBLIC", isPublished: true });
    return (years.filter(Boolean) as string[]).sort((a, b) => b.localeCompare(a));
  } catch {
    return [];
  }
}
