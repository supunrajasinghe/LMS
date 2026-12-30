import { ApiError, readBody, requireStudent, route } from "@/lib/api/http";
import { answerSchema } from "@/lib/exams/answer-schema";
import { saveAnswer } from "@/lib/exams/attempts";

/** Saves the answer to question n (from 0). Safe to repeat. */
export const PUT = route(async (req, ctx: RouteContext<"/api/v1/exams/[id]/answers/[n]">) => {
  const user = await requireStudent(req);
  const { id, n } = await ctx.params;
  const answer = answerSchema.safeParse(await readBody(req));
  if (!answer.success || !/^\d{1,3}$/.test(n)) throw new ApiError(422, "INVALID", "Bad answer.");
  await saveAnswer(user, id, Number(n), answer.data);
});
