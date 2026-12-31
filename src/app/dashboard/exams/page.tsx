import type { Metadata } from "next";
import Link from "next/link";
import { ExamList } from "@/components/exams/exam-list";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import type { ExamState } from "@/lib/api/types";
import { listStudentExams } from "@/lib/exams/student-queries";
import { examRow } from "@/lib/exams/student-view";
import { getSiteT, getT } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).titles.exams };
}

export default async function StudentExamsPage({ searchParams }: PageProps<"/dashboard/exams">) {
  const user = await requireRole("STUDENT", "/dashboard/exams");
  const [{ tab: asked }, exams, t] = await Promise.all([searchParams, listStudentExams(user.id), getT()]);
  const e = t.exams;
  const rows = exams.map(examRow);
  // In the order of the states: a running clock first, a paper that opens later last.
  const inStates = (...states: ExamState[]) => states.flatMap((s) => rows.filter((r) => r.state === s));
  const tabs = [
    { id: "todo", label: e.todo, exams: inStates("IN_PROGRESS", "TO_DO", "NOT_OPEN"), empty: e.todoEmpty, more: e.locked, moreExams: inStates("LOCKED") },
    { id: "waiting", label: e.tabWaiting, exams: inStates("SENT"), empty: e.noneWaiting, more: "", moreExams: [] },
    { id: "results", label: e.results, exams: inStates("MARKED"), empty: e.resultsEmpty, more: e.closed, moreExams: inStates("MISSED") },
  ];
  const tab = tabs.find((x) => x.id === asked) ?? tabs[0];
  return (
    <>
      <PageHeader title={e.title} description={e.description} />
      <nav aria-label={e.title} className="mb-5 flex rounded-xl bg-muted p-1 sm:w-fit">
        {tabs.map((x) => (
          <Link
            key={x.id}
            href={x.id === "todo" ? "/dashboard/exams" : `/dashboard/exams?tab=${x.id}`}
            aria-current={x === tab ? "page" : undefined}
            scroll={false}
            className={cn(
              "flex min-h-10 min-w-0 flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1.5 text-sm font-medium transition-colors max-sm:[&:lang(si)]:text-[0.78rem] sm:min-w-36 sm:px-4",
              x === tab ? "border bg-card shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {x.label}{x.exams.length > 0 && <span className="tabular-nums">({x.exams.length})</span>}
          </Link>
        ))}
      </nav>
      {tab.exams.length > 0 ? (
        <ExamList exams={tab.exams} />
      ) : (
        <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-8 text-center text-sm text-muted-foreground">{tab.empty}</p>
      )}
      {tab.moreExams.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-semibold text-muted-foreground">{tab.more}</h2>
          <ExamList exams={tab.moreExams} />
        </section>
      )}
    </>
  );
}
