import { ArrowLeft, CheckCircle2, Clock, Download, FileText, Lock, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EssayUploader } from "@/components/exams/essay-uploader";
import { McqPlayer } from "@/components/exams/mcq-player";
import { StartExamButton } from "@/components/exams/start-button";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { isPdfKey, OPTION_LETTERS } from "@/lib/exams/constants";
import { percent } from "@/lib/exams/grading";
import { canAccessExam, finalizeIfExpired, findSubmission, loadExam } from "@/lib/exams/service";
import { getLang, getT } from "@/lib/i18n/server";
import { monthLabel, payableMonths } from "@/lib/months";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Exam" };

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
  const subtitle = exam.visibility === "PUBLIC" ? x.freePaper : exam.month ? monthLabel(exam.month, "long", lang) : "";

  if (!(await canAccessExam(user, exam))) {
    const payable = exam.month && payableMonths().includes(exam.month);
    return (
      <>
        <PageHeader title={exam.title} description={subtitle}>{back}</PageHeader>
        <div className="rounded-2xl border bg-card px-6 py-12 text-center">
          <Lock className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-semibold">{x.lockedTitle}</p>
          <p className="mt-1 text-sm text-muted-foreground">{x.lockedBody(exam.month ? monthLabel(exam.month, "long", lang) : null)}</p>
          {payable && (
            <Button asChild className="mt-5"><Link href={`/dashboard/payments?batch=${exam.batchId}&month=${exam.month}`}>{t.month.payFor(monthLabel(exam.month!, "short", lang))}</Link></Button>
          )}
        </div>
      </>
    );
  }

  let sub = await findSubmission(id, user.id);

  /* ---------- MCQ ---------- */
  if (exam.type === "MCQ") {
    if (sub) sub = await finalizeIfExpired(sub, exam);

    if (!sub) {
      return (
        <>
          <PageHeader title={exam.title} description={subtitle}>{back}</PageHeader>
          <div className="max-w-xl rounded-2xl border bg-card p-6">
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-muted-foreground">{x.questions}</dt><dd className="text-2xl font-semibold">{exam.questions.length}</dd></div>
              <div><dt className="text-muted-foreground">{x.time}</dt><dd className="text-2xl font-semibold">{x.minutes(exam.durationMinutes)}</dd></div>
            </dl>
            {exam.instructions && <p className="mt-5 whitespace-pre-wrap text-sm">{exam.instructions}</p>}
            <ul className="mt-5 space-y-1.5 text-sm text-muted-foreground">
              {x.rules.map((r) => <li key={r}>• {r}</li>)}
            </ul>
            <div className="mt-6"><StartExamButton examId={id} minutes={exam.durationMinutes} /></div>
          </div>
        </>
      );
    }

    if (sub.status === "IN_PROGRESS") {
      const answers = Object.fromEntries((sub.mcqAnswers ?? []).map((a) => [a.questionIndex, a.selectedOptionIndex]));
      return (
        <McqPlayer
          examId={id}
          title={exam.title}
          questions={exam.questions.map((q) => ({ questionText: q.questionText, hasImage: Boolean(q.questionImageR2Key), options: [...q.options] }))}
          initialAnswers={answers}
          deadline={sub.deadlineAt!.toISOString()}
          serverNow={new Date().toISOString()}
        />
      );
    }

    // Graded: score + review with the right answers and explanations.
    const chosen = new Map((sub.mcqAnswers ?? []).map((a) => [a.questionIndex, a.selectedOptionIndex]));
    const pct = percent(sub.score, sub.totalMarks) ?? 0;
    return (
      <>
        <PageHeader title={exam.title} description={subtitle}>{back}</PageHeader>
        <section className="mb-6 flex flex-col items-center gap-2 rounded-2xl bg-primary p-6 text-center text-primary-foreground sm:flex-row sm:justify-between sm:text-left">
          <div>
            <p className="text-sm text-primary-foreground/75">{x.yourScore}</p>
            <p className="text-4xl font-semibold tabular-nums">{sub.score}<span className="text-2xl text-primary-foreground/70">/{sub.totalMarks}</span></p>
          </div>
          <p className="text-5xl font-semibold tabular-nums">{pct}%</p>
        </section>
        <h2 className="mb-3 font-semibold">{x.review}</h2>
        <ol className="space-y-4">
          {exam.questions.map((q, i) => {
            const pick = chosen.get(i);
            const right = pick === q.correctOptionIndex;
            return (
              <li key={i} className="rounded-2xl border bg-card p-4 sm:p-5">
                <div className="flex items-start gap-2">
                  {right ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" /> : <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />}
                  <p className="whitespace-pre-wrap"><span className="font-semibold">{i + 1}.</span> {q.questionText}</p>
                </div>
                {q.questionImageR2Key && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/files/exam/${id}?q=${i}`} alt="" className="mt-3 max-h-64 rounded-lg border object-contain" />
                )}
                <ul className="mt-3 space-y-1.5">
                  {q.options.map((opt, oi) => (
                    <li key={oi} className={cn("flex gap-2 rounded-lg px-3 py-2 text-sm", oi === q.correctOptionIndex ? "bg-success/10 font-medium text-success" : oi === pick ? "bg-destructive/10 text-destructive" : "text-muted-foreground")}>
                      <span className="font-semibold">{OPTION_LETTERS[oi]}.</span> {opt}
                      {oi === pick && <span className="ml-auto text-xs">{x.yourAnswer}</span>}
                    </li>
                  ))}
                </ul>
                {pick === undefined && <p className="mt-2 text-xs text-muted-foreground">{x.notAnswered}</p>}
                {q.explanation && <p className="mt-3 rounded-lg bg-secondary px-3 py-2 text-sm"><span className="font-medium">{x.explanation}</span>{q.explanation}</p>}
              </li>
            );
          })}
        </ol>
      </>
    );
  }

  /* ---------- essay ---------- */
  const graded = sub?.status === "GRADED";
  return (
    <>
      <PageHeader title={exam.title} description={`${subtitle} · ${x.essaySubtitle(exam.totalMarks ?? 0, exam.durationMinutes)}`}>{back}</PageHeader>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section className="space-y-4">
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="font-semibold">{x.getPaper}</h2>
            {exam.instructions && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{exam.instructions}</p>}
            <Button variant="secondary" asChild className="mt-4"><a href={`/api/files/exam/${id}`} target="_blank" rel="noreferrer"><Download /> {x.openPaper}</a></Button>
          </div>
          {graded && (
            <div className="rounded-2xl border bg-card p-5">
              <p className="text-sm text-muted-foreground">{x.yourMarks}</p>
              <p className="text-3xl font-semibold tabular-nums">{sub!.score}<span className="text-lg text-muted-foreground">/{sub!.totalMarks}</span> <span className="text-lg text-primary">{percent(sub!.score, sub!.totalMarks)}%</span></p>
              {sub!.teacherFeedback && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-secondary px-3 py-2 text-sm"><span className="font-medium">{x.teacher}</span>{sub!.teacherFeedback}</p>}
              {(sub!.correctedImageR2Keys?.length ?? 0) > 0 && (
                <div className="mt-4">
                  <p className="mb-2 text-sm font-medium">{x.markedPages}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {sub!.correctedImageR2Keys!.map((_, i) => (
                      <a key={i} href={`/api/files/submission/${sub!._id}?kind=corrected&n=${i}`} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/files/submission/${sub!._id}?kind=corrected&n=${i}`} alt={x.markedPage(i + 1)} className="aspect-[3/4] w-full rounded-lg border object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="font-semibold">{graded ? x.yourPages : x.uploadAnswers}</h2>
          {sub?.status === "SUBMITTED" && (
            <p className="mb-4 mt-2 flex items-center gap-2 rounded-lg bg-highlight/15 px-3 py-2 text-sm"><Clock className="size-4" /> {x.sentNote}</p>
          )}
          {graded && sub!.essayImageR2Keys!.some(isPdfKey) ? (
            <a href={`/api/files/submission/${sub!._id}?kind=answer&n=0`} target="_blank" rel="noreferrer" className="mt-3 flex items-center gap-3 rounded-xl border bg-background p-3 text-sm hover:bg-muted">
              <FileText className="size-5 text-primary" /> <span className="font-medium">{x.yourPdf}</span>
            </a>
          ) : graded ? (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {sub!.essayImageR2Keys!.map((_, i) => (
                <a key={i} href={`/api/files/submission/${sub!._id}?kind=answer&n=${i}`} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/files/submission/${sub!._id}?kind=answer&n=${i}`} alt={x.answerPage(i + 1)} className="aspect-[3/4] w-full rounded-lg border object-cover" />
                </a>
              ))}
            </div>
          ) : (
            <div className="mt-3">
              <EssayUploader key={(sub?.essayImageR2Keys ?? []).join(",")} examId={id} submissionId={sub ? String(sub._id) : null} savedKeys={sub?.essayImageR2Keys ?? []} />
            </div>
          )}
        </section>
      </div>
    </>
  );
}
