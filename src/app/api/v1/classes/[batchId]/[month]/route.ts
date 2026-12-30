import { ApiError, requireStudent, route } from "@/lib/api/http";
import type { ClassMonth } from "@/lib/api/types";
import { getBatch } from "@/lib/batches/queries";
import { cardStatus } from "@/lib/cards/queries";
import { countMonthMaterials, monthMaterials } from "@/lib/classes/queries";
import { listStudentExams } from "@/lib/exams/student-queries";
import { examRow } from "@/lib/exams/student-view";
import { isMonthKey, payableMonths } from "@/lib/months";

/** One month of a batch. The paid-content gate (spec §5): only a count without an ACTIVE card. */
export const GET = route(async (req, ctx: RouteContext<"/api/v1/classes/[batchId]/[month]">): Promise<ClassMonth> => {
  const user = await requireStudent(req);
  const { batchId, month } = await ctx.params;
  const batch = isMonthKey(month) ? await getBatch(batchId) : null;
  if (!batch) throw new ApiError(404, "NOT_FOUND", "Not found.");
  const base = { batchTitle: batch.title, month };
  const status = await cardStatus(user.id, batchId, month);
  if (status !== "ACTIVE") {
    return { ...base, locked: true, items: await countMonthMaterials(batchId, month), waiting: status === "PENDING", payable: batch.isActive && payableMonths().includes(month) };
  }
  const [items, exams] = await Promise.all([monthMaterials(batchId, month), listStudentExams(user.id, { batchId, month })]);
  return {
    ...base,
    locked: false,
    lessons: items.filter((m) => m.type === "VIDEO").map(({ id, title, description, videoUrl }) => ({ id, title, description, videoUrl })),
    exams: exams.map(examRow),
    files: items.filter((m) => m.type !== "VIDEO").map(({ id, title, type, fileSize, hasFile }) => ({ id, title, type, fileSize, hasFile })),
  };
});
