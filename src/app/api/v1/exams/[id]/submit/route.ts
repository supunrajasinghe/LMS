import { requireStudent, route } from "@/lib/api/http";
import type { ExamView } from "@/lib/api/types";
import { submitAttempt } from "@/lib/exams/attempts";
import { studentExam } from "@/lib/exams/student-view";

/** Hands the paper in (safe to repeat) and answers with what comes next: sent, or the marks. */
export const POST = route(async (req, ctx: RouteContext<"/api/v1/exams/[id]/submit">): Promise<ExamView> => {
  const user = await requireStudent(req);
  const { id } = await ctx.params;
  await submitAttempt(user, id);
  return studentExam(user.id, id);
});
