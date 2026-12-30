import { route } from "@/lib/api/http";
import type { FreeMaterials } from "@/lib/api/types";
import { listPublicMaterials, listPublicMaterialYears, parseMaterialType } from "@/lib/materials/public";

/** The free archive: ?type= &year= &q=. No login. */
export const GET = route(async (req): Promise<FreeMaterials> => {
  const p = req.nextUrl.searchParams;
  const [items, years] = await Promise.all([
    listPublicMaterials({ type: parseMaterialType(p.get("type")), year: p.get("year") ?? undefined, q: p.get("q") ?? undefined, limit: 100 }),
    listPublicMaterialYears(),
  ]);
  return {
    items: items.map(({ id, title, description, type, year, fileUrl, fileSize, videoUrl }) => ({ id, title, description, type, year, fileSize, hasFile: Boolean(fileUrl), videoUrl })),
    years,
  };
});
