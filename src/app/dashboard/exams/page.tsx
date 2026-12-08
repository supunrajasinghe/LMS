import type { Metadata } from "next";
import { ExamList } from "@/components/exams/exam-list";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import { listStudentExams } from "@/lib/exams/student-queries";

export const metadata: Metadata = { title: "Exams" };

export default async function StudentExamsPage() {
  const user = await requireRole("STUDENT", "/dashboard/exams");
  const exams = await listStudentExams(user.id);
  const todo = exams.filter((e) => e.unlocked && (e.status === null || e.status === "IN_PROGRESS"));
  const waiting = exams.filter((e) => e.status === "SUBMITTED");
  const done = exams.filter((e) => e.status === "GRADED");
  const locked = exams.filter((e) => !e.unlocked);
  return (
    <>
      <PageHeader title="Exams" description="Timed MCQ papers give your marks at once; essay papers are marked by the teacher." />
      <div className="space-y-8">
        <section>
          <h2 className="mb-3 font-semibold">To do</h2>
          <ExamList exams={todo} empty="Nothing to do right now." />
        </section>
        {waiting.length > 0 && (
          <section>
            <h2 className="mb-3 font-semibold">Waiting for marks</h2>
            <ExamList exams={waiting} empty="" />
          </section>
        )}
        <section>
          <h2 className="mb-3 font-semibold">Results</h2>
          <ExamList exams={done} empty="Your marks will appear here." />
        </section>
        {locked.length > 0 && (
          <section>
            <h2 className="mb-3 font-semibold text-muted-foreground">Locked</h2>
            <ExamList exams={locked} empty="" />
          </section>
        )}
      </div>
    </>
  );
}
