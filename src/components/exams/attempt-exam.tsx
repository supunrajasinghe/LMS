import { CheckCircle2, Clock, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { McqPlayer } from "@/components/exams/mcq-player";
import { McqReview } from "@/components/exams/mcq-review";
import { RefreshAt } from "@/components/exams/refresh-at";
import { SheetLines } from "@/components/exams/sheet-lines";
import { SheetPlayer } from "@/components/exams/sheet-player";
import { StartExamButton } from "@/components/exams/start-button";
import { PageHeader } from "@/components/shell/page-header";
import { SUBMIT_GRACE_SECONDS } from "@/lib/exams/constants";
import { percent } from "@/lib/exams/grading";
import type { ExamLean } from "@/lib/exams/service";
import { gradeSheet, readAnswers, resultsReleased, sheetDeadline, sheetPhase, sheetTotal } from "@/lib/exams/sheet";
import { linesOf, myAttempt, sectionsOf, writtenMarksOf } from "@/lib/exams/attempts";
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

/** A student's MCQ paper or answer sheet, from "not open yet" to results. The caller has checked access. */
export async function AttemptExam({ exam, studentId, subtitle, back }: { exam: ExamLean; studentId: string; subtitle: string; back: ReactNode }) {
  const id = String(exam._id);
  const [sub, t, lang] = await Promise.all([myAttempt(id, studentId), getT(), getLang()]);
  const s = t.sheet;
  const sheet = linesOf(exam);
  const now = new Date();
  const serverNow = now.toISOString();
  const mcq = exam.type === "MCQ";
  // Always set on an answer sheet, optional on an MCQ paper (D-42).
  const { opensAt, closesAt } = exam;
  const header = <PageHeader title={exam.title} description={`${subtitle} · ${s.subtitle(sheet.length, sheetTotal(sheet))}`}>{back}</PageHeader>;

  if (!sub) {
    const phase = sheetPhase(exam, now);
    if (phase === "CLOSED") return <>{header}<Notice icon={Lock} title={s.closedTitle}>{s.closedBody}</Notice></>;
    const rules = mcq ? [...t.exam.rules, ...(closesAt ? [s.marksLater] : [])] : [...s.rules, s.marksLater];
    const minutes = Math.max(1, Math.floor((sheetDeadline(now, exam.durationMinutes, closesAt).getTime() - now.getTime()) / 60_000));
    return (
      <>
        {header}
        <div className="max-w-xl rounded-2xl border bg-card p-6">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-muted-foreground">{t.exam.questions}</dt><dd className="text-2xl font-semibold">{sheet.length}</dd></div>
            <div><dt className="text-muted-foreground">{t.exam.time}</dt><dd className="text-2xl font-semibold">{t.exam.minutes(exam.durationMinutes)}</dd></div>
            {opensAt && <div><dt className="text-muted-foreground">{s.opens}</dt><dd className="font-medium">{dateTimeLabel(opensAt, lang)}</dd></div>}
            {closesAt && <div><dt className="text-muted-foreground">{s.closes}</dt><dd className="font-medium">{dateTimeLabel(closesAt, lang)}</dd></div>}
          </dl>
          {exam.instructions && <p className="mt-5 whitespace-pre-wrap text-sm">{exam.instructions}</p>}
          <ul className="mt-5 space-y-1.5 text-sm text-muted-foreground">{rules.map((r) => <li key={r}>• {r}</li>)}</ul>
          {phase === "BEFORE" && opensAt ? (
            <p className="mt-6 flex items-center gap-2 rounded-lg bg-highlight/15 px-3 py-2 text-sm">
              <Clock className="size-4 shrink-0" /> {s.notOpen(dateTimeLabel(opensAt, lang))}
              <RefreshAt at={opensAt.toISOString()} serverNow={serverNow} />
            </p>
          ) : (
            <div className="mt-6 space-y-3">
              {minutes < exam.durationMinutes && <p className="rounded-lg bg-highlight/15 px-3 py-2 text-sm">{s.shorter(minutes)}</p>}
              <StartExamButton examId={id} minutes={minutes} />
            </div>
          )}
        </div>
      </>
    );
  }

  const answers = readAnswers(sub);
  if (sub.status === "IN_PROGRESS") {
    const attempt = {
      examId: id,
      title: exam.title,
      initialAnswers: Object.fromEntries(answers.map((a) => [a.questionIndex, { selected: a.selected, text: a.text }])),
      deadline: sub.deadlineAt!.toISOString(),
      serverNow,
    };
    if (!mcq) return <SheetPlayer {...attempt} sections={sectionsOf(exam)} lines={sheet.map((q) => ({ kind: q.kind, optionCount: q.optionCount, marks: q.marks, space: q.space }))} />;
    const questions = exam.questions.map((q, i) => ({ questionText: q.questionText, hasImage: Boolean(q.questionImageR2Key), kind: sheet[i].kind, options: [...q.options], marks: sheet[i].marks }));
    return <McqPlayer {...attempt} questions={questions} marksAtOnce={!closesAt} />;
  }

  const released = resultsReleased(exam, now);
  // An MCQ paper shows its choice questions at once, even while written answers wait.
  if (!released || (!mcq && sub.status !== "GRADED")) {
    const answered = answers.filter((a) => a.selected.length || a.text.trim()).length;
    return (
      <>
        {header}
        <Notice icon={CheckCircle2} title={s.sentTitle}>
          <p>{s.answeredCount(answered, sheet.length)}</p>
          <p className="mt-1">{released || !closesAt ? s.markingBody : s.sentBody(dateTimeLabel(closesAt, lang))}</p>
        </Notice>
        {!released && closesAt && <RefreshAt at={new Date(closesAt.getTime() + SUBMIT_GRACE_SECONDS * 1000).toISOString()} serverNow={serverNow} />}
      </>
    );
  }

  const { lines, score, totalMarks, complete } = gradeSheet(sheet, answers, writtenMarksOf(sub));
  return (
    <>
      {header}
      <section className="mb-6 flex flex-col items-center gap-2 rounded-2xl bg-primary p-6 text-center text-primary-foreground sm:flex-row sm:justify-between sm:text-left">
        <div>
          <p className="text-sm text-primary-foreground/75">{complete ? t.exam.yourScore : s.soFar}</p>
          <p className="text-4xl font-semibold tabular-nums">{score}<span className="text-2xl text-primary-foreground/70">/{totalMarks}</span></p>
        </div>
        {complete && <p className="text-5xl font-semibold tabular-nums">{percent(score, totalMarks) ?? 0}%</p>}
      </section>
      {!complete && <p className="mb-6 flex items-center gap-2 rounded-lg bg-highlight/15 px-3 py-2 text-sm"><Clock className="size-4 shrink-0" /> {s.writtenWaiting(lines.filter((l) => l.state === "TO_MARK").length)}</p>}
      {sub.teacherFeedback && <p className="mb-6 whitespace-pre-wrap rounded-2xl border bg-card px-4 py-3 text-sm"><span className="font-medium">{t.exam.teacher}</span>{sub.teacherFeedback}</p>}
      <h2 className="mb-3 font-semibold">{t.exam.review}</h2>
      {mcq ? <McqReview exam={exam} questionLines={sheet} answers={answers} lines={lines} t={t} /> : <SheetLines sheet={sheet} sections={sectionsOf(exam)} answers={answers} lines={lines} text={s.lines} />}
    </>
  );
}
