import { ArrowLeft } from "lucide-react";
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
      <MarkingHeader m={m} note={m.status === "GRADED" ? tr("marked (you can change it)") : undefined} />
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

/** Whose answer it is, and how many are left. */
async function MarkingHeader({ m, note, children }: { m: { examId: string; examTitle: string; studentName: string; studentCode: string | null; waiting: number }; note?: string; children?: React.ReactNode }) {
  const tr = await getTr();
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <Link href="/admin/submissions" className="-ml-1 inline-flex min-h-10 items-center gap-1 pr-2 hover:text-foreground"><ArrowLeft className="size-4" /> {tr("Marking")}</Link>
        {m.waiting > 0 && <span className="tabular-nums">{tr("{n} more waiting", { n: m.waiting })}</span>}
      </div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold leading-snug sm:text-2xl">{m.studentName}</h1>
          <p className="text-sm text-muted-foreground">{[m.examTitle, m.studentCode, note].filter(Boolean).join(" · ")}</p>
        </div>
        {children}
      </div>
    </div>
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
      <MarkingHeader m={m}>
        <p className="shrink-0 text-3xl font-bold tabular-nums">
          {m.score}<span className="text-lg font-semibold text-muted-foreground">/{m.totalMarks}</span>
          {!m.final && <span className="block text-right text-sm font-normal text-muted-foreground">{tr("so far")}</span>}
        </p>
      </MarkingHeader>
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
