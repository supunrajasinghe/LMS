import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GradeForm } from "@/components/admin/grade-form";
import { PhotoViewer } from "@/components/admin/photo-viewer";
import { WrittenForm } from "@/components/admin/written-form";
import { SheetLines } from "@/components/exams/sheet-lines";
import { requireRole } from "@/lib/auth/session";
import { OPTION_LETTERS } from "@/lib/exams/constants";
import { sheetGroups } from "@/lib/exams/sheet";
import { getMarking, getAttemptMarking, type AttemptMarking } from "@/lib/exams/marking";
import { getTr } from "@/lib/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Mark answers") });

export default async function MarkSubmissionPage({ params }: PageProps<"/admin/submissions/[id]">) {
  const tr = await getTr();
  await requireRole("ADMIN", "/admin/submissions");
  const { id } = await params;
  const attempt = await getAttemptMarking(id);
  if (attempt) return <AttemptMarkingView key={attempt.id} m={attempt} />;
  const m = await getMarking(id);
  if (!m) notFound();
  const urls = Array.from({ length: m.pages }, (_, i) => `/api/files/submission/${m.id}?kind=answer&n=${i}`);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <Link href="/admin/submissions" className="text-sm text-muted-foreground hover:text-foreground">← {tr("Marking")}</Link>
          <h1 className="mt-1 text-xl font-semibold">{m.studentName} <span className="font-mono text-sm text-muted-foreground">{m.studentCode}</span></h1>
          <p className="text-sm text-muted-foreground">{m.examTitle}{m.status === "GRADED" ? ` · ${tr("marked (you can change it)")}` : ""}</p>
        </div>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_22rem]">
        {m.pdf ? (
          <div className="overflow-hidden rounded-2xl border bg-card">
            <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5 text-sm">
              <span className="font-medium">{tr("Answer (PDF)")}</span>
              <a href={urls[0]} target="_blank" rel="noreferrer" className="text-primary hover:underline">{tr("Open in a new tab")}</a>
            </div>
            <iframe src={urls[0]} title={tr("Answer PDF")} className="h-[80vh] w-full bg-muted" />
          </div>
        ) : (
          <PhotoViewer urls={urls} />
        )}
        <aside className="rounded-2xl border bg-card p-5 xl:sticky xl:top-20">
          <GradeForm
            submissionId={m.id}
            total={m.examTotal}
            initialScore={m.score}
            initialFeedback={m.feedback}
            savedCorrected={m.correctedKeys}
            nextId={m.nextId}
          />
        </aside>
      </div>
    </>
  );
}

/** An MCQ paper or answer sheet: written answers to mark first, then the whole paper against the key. */
async function AttemptMarkingView({ m }: { m: AttemptMarking }) {
  const tr = await getTr();
  const by = new Map(m.answers.map((a) => [a.questionIndex, a]));
  const groups = sheetGroups(m.sections, m.sheet);
  const written = m.sheet.flatMap((q, i) => {
    const text = by.get(i)?.text ?? "";
    if (q.kind !== "WRITTEN" || !text.trim()) return [];
    return [{ questionIndex: i, text, modelAnswer: q.modelAnswer, question: m.questions[i]?.text ?? "", section: groups.findLast((g) => g.start <= i)?.title ?? "", imageUrl: m.questions[i]?.hasImage ? `/api/files/exam/${m.examId}?q=${i}` : null, max: q.marks, marks: m.lines[i].marks }];
  });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <Link href="/admin/submissions" className="text-sm text-muted-foreground hover:text-foreground">← {tr("Marking")}</Link>
          <h1 className="mt-1 text-xl font-semibold">{m.studentName} <span className="font-mono text-sm text-muted-foreground">{m.studentCode}</span></h1>
          <p className="text-sm text-muted-foreground">{m.examTitle}</p>
        </div>
        <p className="text-2xl font-semibold tabular-nums">
          {m.score}<span className="text-base text-muted-foreground">/{m.totalMarks}</span>
          {!m.final && <span className="ml-2 text-sm font-normal text-muted-foreground">{tr("so far")}</span>}
        </p>
      </div>
      {m.lines.some((l) => l.state === "NO_KEY") && (
        <p className="mb-4 rounded-lg bg-highlight/15 px-3 py-2 text-sm">
          {tr("The answer key is not complete.")} <Link href={`/admin/exams/${m.examId}`} className="font-medium text-primary hover:underline">{tr("Enter the key")}</Link>
        </p>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {written.length > 0 && (
          <section>
            <h2 className="mb-3 font-semibold">{tr("Written answers")}</h2>
            <WrittenForm submissionId={m.id} items={written} feedback={m.feedback} nextId={m.nextId} />
          </section>
        )}
        <section>
          <h2 className="mb-3 font-semibold">{tr("Whole paper")}</h2>
          <SheetLines sheet={m.sheet} sections={m.sections} answers={m.answers} lines={m.lines} {...(m.examType === "MCQ" ? { label: (o: number) => OPTION_LETTERS[o], prompts: m.questions.map((q) => q.text) } : {})} text={{ rightAnswer: tr("Right answer:"), notAnswered: tr("Not answered"), noKey: tr("no key yet"), toMark: tr("to mark"), modelAnswer: tr("Model answer:") }} />
        </section>
      </div>
    </>
  );
}
