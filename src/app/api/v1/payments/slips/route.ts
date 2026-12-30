import { ApiError, readBody, requireStudent, route } from "@/lib/api/http";
import { sendSlip } from "@/lib/cards/slip";

/** Sends an uploaded slip: { batchId, month, count, slipKey }. A month that is waiting or paid is refused. */
export const POST = route(async (req): Promise<{ message: string }> => {
  const user = await requireStudent(req);
  const sent = await sendSlip(user.id, await readBody(req));
  if (!sent.ok) throw new ApiError(422, "INVALID", sent.error, { fields: sent.fieldErrors });
  return { message: sent.message };
});
