import { requireStudent, route } from "@/lib/api/http";
import type { ExamView } from "@/lib/api/types";
import { startAttempt } from "@/lib/exams/attempts";
import { studentExam } from "@/lib/exams/student-view";

/** Starts the clock once and answers with the paper. */
export const POST = route(async (req, ctx: RouteContext<"/api/v1/exams/[id]/start">): Promise<ExamView> => {
  const user = await requireStudent(req);
  const { id } = await ctx.params;
  await startAttempt(user, id);
  return studentExam(user.id, id);
});
