import { requireStudent, route } from "@/lib/api/http";
import type { GivenMaterials } from "@/lib/api/types";
import { givenMaterials, lessonsAndFiles } from "@/lib/classes/queries";

/** Tutes and lessons given to this student by name (D-49). */
export const GET = route(async (req): Promise<GivenMaterials> => lessonsAndFiles(await givenMaterials((await requireStudent(req)).id)));
