import { ArrowLeft, Clock, Download, FileText, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AttemptExam } from "@/components/exams/attempt-exam";
import { EssayUploader } from "@/components/exams/essay-uploader";
import { ExamNotice } from "@/components/exams/exam-notice";
import { ScoreHero } from "@/components/exams/score-hero";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { isPdfKey } from "@/lib/exams/constants";
import { ExamNotFoundError, loadExam } from "@/lib/exams/service";
import { examView } from "@/lib/exams/student-view";
import { getLang, getSiteT, getT } from "@/lib/i18n/server";
import { monthLabel } from "@/lib/months";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).titles.exam };
}

export default async function StudentExamPage({ params }: PageProps<"/dashboard/exams/[id]">) {
  const { id } = await params;
  const user = await requireRole("STUDENT", `/dashboard/exams/${id}`);
  const exam = await loadExam(id);
  if (!exam || !exam.isPublished) notFound();
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const x = t.exam;

  const back = (
    <Link href="/dashboard/exams" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> {x.back}</Link>
  );
  const subtitle = exam.visibility === "PUBLIC" ? x.freePaper : exam.visibility === "STUDENTS" ? x.forYou : exam.month ? monthLabel(exam.month, "long", lang) : "";

  const view = await examView(user.id, exam).catch((error) => {
    if (error instanceof ExamNotFoundError) notFound();
    throw error;
  });
  if (view.state === "LOCKED") {
    return (
      <>
        <PageHeader title={exam.title} description={subtitle}>{back}</PageHeader>
        <ExamNotice icon={Lock} title={x.lockedTitle}>
          <p>{x.lockedBody(exam.month ? monthLabel(exam.month, "long", lang) : null)}</p>
          {view.pay && (
            <Button asChild className="mt-5 h-11"><Link href={`/dashboard/payments?batch=${view.pay.batchId}&month=${view.pay.month}`}>{t.month.payFor(monthLabel(view.pay.month, "short", lang))}</Link></Button>
          )}
        </ExamNotice>
      </>
    );
  }

  if (view.state !== "ESSAY") return <AttemptExam view={view} subtitle={subtitle} back={back} />;

  const { sent } = view;
  const marked = sent?.marked;
  return (
    <>
      <PageHeader title={exam.title} description={`${subtitle} · ${x.essaySubtitle(exam.totalMarks ?? 0, exam.durationMinutes)}`}>{back}</PageHeader>
      {marked && <ScoreHero label={x.yourMarks} score={marked.score} total={marked.totalMarks} percent={marked.percent} />}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section className="space-y-4">
          {marked && (marked.feedback || marked.pages > 0) && (
            <div className="space-y-4 rounded-2xl border bg-card p-5">
              {marked.feedback && <p className="whitespace-pre-wrap"><span className="font-semibold">{x.teacher}</span>{marked.feedback}</p>}
              {marked.pages > 0 && (
                <div>
                  <p className="mb-2 font-semibold">{x.markedPages}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {Array.from({ length: marked.pages }, (_, i) => (
                      <a key={i} href={`/api/files/submission/${sent.submissionId}?kind=corrected&n=${i}`} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/files/submission/${sent.submissionId}?kind=corrected&n=${i}`} alt={x.markedPage(i + 1)} className="aspect-[3/4] w-full rounded-lg border object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="font-semibold">{x.getPaper}</h2>
            {exam.instructions && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{exam.instructions}</p>}
            <Button variant="secondary" asChild className="mt-4"><a href={`/api/files/exam/${id}`} target="_blank" rel="noreferrer"><Download /> {x.openPaper}</a></Button>
          </div>
        </section>
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="font-semibold">{marked ? x.yourPages : x.uploadAnswers}</h2>
          {sent && !marked && (
            <p className="mb-4 mt-2 flex items-center gap-2 rounded-lg bg-highlight/15 px-3 py-2 text-sm"><Clock className="size-4" /> {x.sentNote}</p>
          )}
          {marked && sent.pages.some(isPdfKey) ? (
            <a href={`/api/files/submission/${sent.submissionId}?kind=answer&n=0`} target="_blank" rel="noreferrer" className="mt-3 flex items-center gap-3 rounded-xl border bg-background p-3 text-sm hover:bg-muted">
              <FileText className="size-5 text-primary" /> <span className="font-medium">{x.yourPdf}</span>
            </a>
          ) : marked ? (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {sent.pages.map((_, i) => (
                <a key={i} href={`/api/files/submission/${sent.submissionId}?kind=answer&n=${i}`} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/files/submission/${sent.submissionId}?kind=answer&n=${i}`} alt={x.answerPage(i + 1)} className="aspect-[3/4] w-full rounded-lg border object-cover" />
                </a>
              ))}
            </div>
          ) : (
            <div className="mt-3">
              <EssayUploader key={(sent?.pages ?? []).join(",")} examId={id} submissionId={sent?.submissionId ?? null} savedKeys={sent?.pages ?? []} />
            </div>
          )}
        </section>
      </div>
    </>
  );
}
