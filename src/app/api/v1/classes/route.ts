import { requireStudent, route } from "@/lib/api/http";
import type { ClassBatch } from "@/lib/api/types";
import { studentClasses } from "@/lib/classes/queries";

export const GET = route(async (req): Promise<ClassBatch[]> => {
  const user = await requireStudent(req);
  return studentClasses(user.id, user.examYear);
});
