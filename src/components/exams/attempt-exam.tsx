import { CheckCircle2, Clock, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { McqPlayer } from "@/components/exams/mcq-player";
import { McqReview } from "@/components/exams/mcq-review";
import { RefreshAt } from "@/components/exams/refresh-at";
import { SheetLines } from "@/components/exams/sheet-lines";
import { SheetPlayer } from "@/components/exams/sheet-player";
import { StartExamButton } from "@/components/exams/start-button";
import { PageHeader } from "@/components/shell/page-header";
import type { ExamView } from "@/lib/api/types";
import { SUBMIT_GRACE_SECONDS } from "@/lib/exams/constants";
import { getLang, getT } from "@/lib/i18n/server";
import { dateTimeLabel } from "@/lib/months";

function Notice({ icon: Icon, title, children }: { icon: typeof Clock; title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border bg-card px-6 py-12 text-center">
      <Icon className="mx-auto size-8 text-muted-foreground" />
      <p className="mt-3 font-semibold">{title}</p>
      <div className="mt-1 text-sm text-muted-foreground">{children}</div>
    </div>
  );
}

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
    if (view.phase === "CLOSED") return <>{header}<Notice icon={Lock} title={s.closedTitle}>{s.closedBody}</Notice></>;
    const rules = mcq ? [...t.exam.rules, ...(closesAt ? [s.marksLater] : [])] : [...s.rules, s.marksLater];
    const { minutes } = view;
    return (
      <>
        {header}
        <div className="max-w-xl rounded-2xl border bg-card p-6">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-muted-foreground">{t.exam.questions}</dt><dd className="text-2xl font-semibold">{questionCount}</dd></div>
            <div><dt className="text-muted-foreground">{t.exam.time}</dt><dd className="text-2xl font-semibold">{t.exam.minutes(view.durationMinutes)}</dd></div>
            {opensAt && <div><dt className="text-muted-foreground">{s.opens}</dt><dd className="font-medium">{dateTimeLabel(opensAt, lang)}</dd></div>}
            {closesAt && <div><dt className="text-muted-foreground">{s.closes}</dt><dd className="font-medium">{dateTimeLabel(closesAt, lang)}</dd></div>}
          </dl>
          {view.instructions && <p className="mt-5 whitespace-pre-wrap text-sm">{view.instructions}</p>}
          <ul className="mt-5 space-y-1.5 text-sm text-muted-foreground">{rules.map((r) => <li key={r}>• {r}</li>)}</ul>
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
        <Notice icon={CheckCircle2} title={s.sentTitle}>
          <p>{s.answeredCount(view.answered, questionCount)}</p>
          <p className="mt-1">{view.released || !closesAt ? s.markingBody : s.sentBody(dateTimeLabel(closesAt, lang))}</p>
        </Notice>
        {!view.released && closesAt && <RefreshAt at={new Date(closesAt.getTime() + SUBMIT_GRACE_SECONDS * 1000).toISOString()} serverNow={serverNow} />}
      </>
    );
  }

  if (view.state !== "RESULTS") return null;
  const { score, totalMarks, complete, questions, answers } = view;
  return (
    <>
      {header}
      <section className="mb-6 flex flex-col items-center gap-2 rounded-2xl bg-primary p-6 text-center text-primary-foreground sm:flex-row sm:justify-between sm:text-left">
        <div>
          <p className="text-sm text-primary-foreground/75">{complete ? t.exam.yourScore : s.soFar}</p>
          <p className="text-4xl font-semibold tabular-nums">{score}<span className="text-2xl text-primary-foreground/70">/{totalMarks}</span></p>
        </div>
        {complete && <p className="text-5xl font-semibold tabular-nums">{view.percent}%</p>}
      </section>
      {!complete && <p className="mb-6 flex items-center gap-2 rounded-lg bg-highlight/15 px-3 py-2 text-sm"><Clock className="size-4 shrink-0" /> {s.writtenWaiting(questions.filter((q) => q.line.state === "TO_MARK").length)}</p>}
      {view.feedback && <p className="mb-6 whitespace-pre-wrap rounded-2xl border bg-card px-4 py-3 text-sm"><span className="font-medium">{t.exam.teacher}</span>{view.feedback}</p>}
      <h2 className="mb-3 font-semibold">{t.exam.review}</h2>
      {mcq ? (
        <McqReview examId={id} questions={questions} answers={answers} t={t} />
      ) : (
        <SheetLines sheet={questions.map((q) => ({ ...q, modelAnswer: q.explanation }))} sections={view.sections} answers={answers} lines={questions.map((q) => q.line)} text={s.lines} />
      )}
    </>
  );
}
