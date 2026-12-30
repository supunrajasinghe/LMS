import { z } from "zod";
import { ApiError, readBody, requireStudent, route } from "@/lib/api/http";
import type { ExamView } from "@/lib/api/types";
import { submitEssay } from "@/lib/exams/service";
import { studentExam } from "@/lib/exams/student-view";

const schema = z.object({ pages: z.array(z.string().max(300)).max(100) });

/** Sends the uploaded pages, in this order; again until the teacher marks them. */
export const POST = route(async (req, ctx: RouteContext<"/api/v1/exams/[id]/essay">): Promise<ExamView> => {
  const user = await requireStudent(req);
  const { id } = await ctx.params;
  const body = schema.safeParse(await readBody(req));
  if (!body.success) throw new ApiError(400, "BAD_REQUEST", "Bad request.");
  await submitEssay(user, id, body.data.pages);
  return studentExam(user.id, id);
});
