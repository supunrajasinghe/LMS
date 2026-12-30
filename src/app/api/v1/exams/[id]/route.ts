import { requireStudent, route } from "@/lib/api/http";
import type { ExamView } from "@/lib/api/types";
import { studentExam } from "@/lib/exams/student-view";

export const GET = route(async (req, ctx: RouteContext<"/api/v1/exams/[id]">): Promise<ExamView> => {
  const user = await requireStudent(req);
  return studentExam(user.id, (await ctx.params).id);
});
