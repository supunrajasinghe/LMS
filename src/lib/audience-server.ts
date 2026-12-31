import "server-only";
/** Reading, checking and storing "who can open this?" for papers and materials (D-48, D-49). */
import { Types } from "mongoose";
import { z } from "zod";
import { isMonthKey } from "@/lib/months";
import { listStudents } from "@/lib/students/queries";
import { Batch } from "@/models/Batch";
import { AUDIENCES, MAX_BATCHES, MAX_STUDENTS } from "./audience";

/** Ids joined with commas, from a hidden field. */
const idsSchema = z.string().transform((v) => [...new Set(v.split(",").filter((id) => /^[a-f0-9]{24}$/.test(id)))]);

/** What <AudiencePicker> sends. */
export const AUDIENCE_FIELDS = ["visibility", "batchIds", "studentIds", "month"] as const;
export const audienceShape = { visibility: z.enum(AUDIENCES), batchIds: idsSchema, studentIds: idsSchema, month: z.string() };
type AudienceInput = z.infer<z.ZodObject<typeof audienceShape>>;

/** For superRefine: the parts the chosen audience needs. */
export function refineAudience(d: AudienceInput, ctx: { addIssue: (issue: { code: "custom"; path: string[]; message: string }) => void }) {
  const issue = (field: string, message: string) => ctx.addIssue({ code: "custom", path: [field], message });
  if (d.visibility === "PAID") {
    if (d.batchIds.length === 0) issue("batchIds", "Choose at least one batch");
    if (d.batchIds.length > MAX_BATCHES) issue("batchIds", `Choose at most ${MAX_BATCHES} batches`);
    if (!isMonthKey(d.month)) issue("month", "Choose the month");
  }
  if (d.visibility === "STUDENTS") {
    if (d.studentIds.length === 0) issue("studentIds", "Choose at least one student");
    if (d.studentIds.length > MAX_STUDENTS) issue("studentIds", `Choose at most ${MAX_STUDENTS} students`);
  }
}

/** Field errors when a chosen batch or student is gone. Connect to the database first. */
export async function missingAudience(d: AudienceInput): Promise<Record<string, string> | null> {
  if (d.visibility === "PAID" && (await Batch.countDocuments({ _id: { $in: d.batchIds } })) !== d.batchIds.length) {
    return { batchIds: "One of these batches no longer exists. Reload and choose again." };
  }
  if (d.visibility === "STUDENTS" && (await listStudents({ ids: d.studentIds, limit: MAX_STUDENTS })).length !== d.studentIds.length) {
    return { studentIds: "One of these students no longer exists. Reload and choose again." };
  }
  return null;
}

/** The stored fields; `batchId` stays the first batch. */
export function audienceDoc(d: AudienceInput) {
  return {
    visibility: d.visibility,
    ...(d.visibility === "PAID" ? { batchId: d.batchIds[0], batchIds: d.batchIds, month: d.month } : {}),
    ...(d.visibility === "STUDENTS" ? { studentIds: d.studentIds } : {}),
  };
}

/** The fields the chosen audience doesn't use, for $unset. */
export function audienceUnset(d: AudienceInput): Record<string, ""> {
  return {
    ...(d.visibility === "PAID" ? {} : { batchId: "" as const, batchIds: "" as const, month: "" as const }),
    ...(d.visibility === "STUDENTS" ? {} : { studentIds: "" as const }),
  };
}

/** `$or` conditions: paid items of any of these batches, old and new. */
export function inBatches(ids: string[]) {
  const some = { $in: ids.map((id) => new Types.ObjectId(id)) };
  return [{ visibility: "PAID" as const, batchId: some }, { visibility: "PAID" as const, batchIds: some }];
}
