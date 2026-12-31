import type { Metadata } from "next";
import { ExamList } from "@/components/exams/exam-list";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import { isMissed, isToDo, listStudentExams } from "@/lib/exams/student-queries";
import { getSiteT, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).titles.exams };
}

export default async function StudentExamsPage() {
  const user = await requireRole("STUDENT", "/dashboard/exams");
  const [exams, t] = await Promise.all([listStudentExams(user.id), getT()]);
  const e = t.exams;
  const todo = exams.filter(isToDo);
  const waiting = exams.filter((x) => x.status === "SUBMITTED");
  const done = exams.filter((x) => x.status === "GRADED");
  const missed = exams.filter(isMissed);
  const locked = exams.filter((x) => !x.unlocked);
  return (
    <>
      <PageHeader title={e.title} description={e.description} />
      <div className="space-y-8">
        <section>
          <h2 className="mb-3 font-semibold">{e.todo}</h2>
          <ExamList exams={todo} empty={e.todoEmpty} />
        </section>
        {waiting.length > 0 && (
          <section>
            <h2 className="mb-3 font-semibold">{e.waiting}</h2>
            <ExamList exams={waiting} empty="" />
          </section>
        )}
        <section>
          <h2 className="mb-3 font-semibold">{e.results}</h2>
          <ExamList exams={done} empty={e.resultsEmpty} />
        </section>
        {missed.length > 0 && (
          <section>
            <h2 className="mb-3 font-semibold text-muted-foreground">{e.closed}</h2>
            <ExamList exams={missed} empty="" />
          </section>
        )}
        {locked.length > 0 && (
          <section>
            <h2 className="mb-3 font-semibold text-muted-foreground">{e.locked}</h2>
            <ExamList exams={locked} empty="" />
          </section>
        )}
      </div>
    </>
  );
}
