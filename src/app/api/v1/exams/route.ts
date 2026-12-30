import { requireStudent, route } from "@/lib/api/http";
import type { ExamRow } from "@/lib/api/types";
import { listStudentExams } from "@/lib/exams/student-queries";
import { examRow } from "@/lib/exams/student-view";

export const GET = route(async (req): Promise<ExamRow[]> => {
  const user = await requireStudent(req);
  return (await listStudentExams(user.id)).map(examRow);
});
