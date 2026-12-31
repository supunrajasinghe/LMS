import { Check, CheckCircle2, Clock, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { ExamNotice } from "@/components/exams/exam-notice";
import { McqPlayer } from "@/components/exams/mcq-player";
import { McqReview } from "@/components/exams/mcq-review";
import { RefreshAt } from "@/components/exams/refresh-at";
import { ReviewFilter } from "@/components/exams/review-filter";
import { ScoreHero } from "@/components/exams/score-hero";
import { SheetLines } from "@/components/exams/sheet-lines";
import { SheetPlayer } from "@/components/exams/sheet-player";
import { StartExamButton } from "@/components/exams/start-button";
import { PageHeader } from "@/components/shell/page-header";
import type { ExamView } from "@/lib/api/types";
import { SUBMIT_GRACE_SECONDS } from "@/lib/exams/constants";
import { countResults } from "@/lib/exams/sheet";
import { getLang, getT } from "@/lib/i18n/server";
import { dateTimeLabel } from "@/lib/months";

/** A student's MCQ paper or answer sheet, from "not open yet" to results. What may be shown is decided in examView(). */
export async function AttemptExam({ view, subtitle, back }: { view: ExamView; subtitle: string; back: ReactNode }) {
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const s = t.sheet;
  const { id, serverNow, questionCount } = view;
  const mcq = view.type === "MCQ";
  // Always set on an answer sheet, optional on an MCQ paper (D-42).
  const opensAt = view.opensAt ? new Date(view.opensAt) : null;
  const closesAt = view.closesAt ? new Date(view.closesAt) : null;
  const header = <PageHeader title={view.title} description={`${subtitle} · ${s.subtitle(questionCount, view.totalMarks)}`}>{back}</PageHeader>;

  if (view.state === "NOT_STARTED") {
    if (view.phase === "CLOSED") return <>{header}<ExamNotice icon={Lock} title={s.closedTitle}>{s.closedBody}</ExamNotice></>;
    const rules = mcq ? [...t.exam.rules, ...(closesAt ? [s.marksLater] : [])] : [...s.rules, s.marksLater];
    const { minutes } = view;
    return (
      <>
        {header}
        <div className="mx-auto max-w-xl overflow-hidden rounded-2xl border bg-card">
          <dl className="grid grid-cols-[1fr_1.7fr_1fr] gap-x-3 gap-y-5 bg-hero p-5 text-hero-foreground sm:p-6">
            {[[t.exam.questions, questionCount], [t.exam.time, t.exam.minutes(view.durationMinutes)], [t.exam.marks, view.totalMarks]].map(([label, value]) => (
              <div key={label}><dt className="text-sm text-hero-foreground/80">{label}</dt><dd className="mt-0.5 whitespace-nowrap text-xl font-bold leading-tight sm:text-2xl [&:lang(si)]:leading-normal">{value}</dd></div>
            ))}
            {(opensAt || closesAt) && (
              <div className="col-span-3 grid grid-cols-2 gap-4 border-t border-white/20 pt-4 text-sm">
                {opensAt && <div><dt className="text-hero-foreground/80">{s.opens}</dt><dd className="font-semibold">{dateTimeLabel(opensAt, lang)}</dd></div>}
                {closesAt && <div><dt className="text-hero-foreground/80">{s.closes}</dt><dd className="font-semibold">{dateTimeLabel(closesAt, lang)}</dd></div>}
              </div>
            )}
          </dl>
          <div className="p-5 sm:p-6">
            {view.instructions && <p className="mb-5 whitespace-pre-wrap font-medium">{view.instructions}</p>}
            <ul className="space-y-2.5 text-sm">{rules.map((r) => <li key={r} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {r}</li>)}</ul>
            {view.phase === "BEFORE" && opensAt ? (
              <p className="mt-6 flex items-center gap-2 rounded-lg bg-highlight/15 px-3 py-2 text-sm">
                <Clock className="size-4 shrink-0" /> {s.notOpen(dateTimeLabel(opensAt, lang))}
                <RefreshAt at={opensAt.toISOString()} serverNow={serverNow} />
              </p>
            ) : (
              <div className="mt-6 space-y-3">
                {minutes < view.durationMinutes && <p className="rounded-lg bg-highlight/15 px-3 py-2 text-sm">{s.shorter(minutes)}</p>}
                <StartExamButton examId={id} minutes={minutes} />
              </div>
            )}
          </div>
        </div>
      </>
    );
  }

  if (view.state === "IN_PROGRESS") {
    const attempt = {
      examId: id,
      title: view.title,
      initialAnswers: Object.fromEntries(view.answers.map((a) => [a.questionIndex, { selected: a.selected, text: a.text }])),
      deadline: view.deadline,
      serverNow,
    };
    return mcq ? <McqPlayer {...attempt} questions={view.questions} marksAtOnce={!closesAt} /> : <SheetPlayer {...attempt} sections={view.sections} lines={view.questions} />;
  }

  if (view.state === "SENT") {
    return (
      <>
        {header}
        <ExamNotice icon={CheckCircle2} tone="success" title={s.sentTitle}>
          <p>{s.answeredCount(view.answered, questionCount)}</p>
          <p className="mt-1">{view.released || !closesAt ? s.markingBody : s.sentBody(dateTimeLabel(closesAt, lang))}</p>
        </ExamNotice>
        {!view.released && closesAt && <RefreshAt at={new Date(closesAt.getTime() + SUBMIT_GRACE_SECONDS * 1000).toISOString()} serverNow={serverNow} />}
      </>
    );
  }

  if (view.state !== "RESULTS") return null;
  const { score, totalMarks, complete, questions, answers } = view;
  const counts = countResults(questions);
  return (
    <>
      {header}
      <ScoreHero label={complete ? t.exam.yourScore : s.soFar} score={score} total={totalMarks} percent={complete ? view.percent : null} counts={counts} names={t.exam.results} />
      {!complete && <p className="mb-5 flex items-center gap-2 rounded-lg bg-highlight/15 px-3 py-2 text-sm"><Clock className="size-4 shrink-0" /> {s.writtenWaiting(questions.filter((q) => q.line.state === "TO_MARK").length)}</p>}
      {view.feedback && <p className="mb-5 whitespace-pre-wrap rounded-2xl border bg-card px-4 py-3 text-sm"><span className="font-medium">{t.exam.teacher}</span>{view.feedback}</p>}
      <ReviewFilter toRevise={counts.PARTLY + counts.WRONG + counts.BLANK}>
        {mcq ? (
          <McqReview examId={id} questions={questions} answers={answers} t={t} />
        ) : (
          <SheetLines sheet={questions.map((q) => ({ ...q, modelAnswer: q.explanation }))} sections={view.sections} answers={answers} lines={questions.map((q) => q.line)} text={s.lines} names={t.exam.results} />
        )}
      </ReviewFilter>
    </>
  );
}
