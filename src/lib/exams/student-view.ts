import "server-only";
import type { ExamQuestion, ExamRow, ExamView } from "@/lib/api/types";
import { payableMonths } from "@/lib/months";
import { StudentCard } from "@/models/StudentCard";
import { linesOf, myAttempt, sectionsOf, writtenMarksOf } from "./attempts";
import { percent } from "./grading";
import { batchIdsOf } from "@/lib/audience";
import { canAccessExam, ExamNotFoundError, findSubmission, loadExam, type ExamLean } from "./service";
import { gradeSheet, readAnswers, resultsReleased, sheetDeadline, sheetPhase, sheetTotal, type SheetQuestion } from "./sheet";
import { isMissed, type StudentExamRow } from "./student-queries";

/**
 * The one place that decides what a student may know about a paper and when,
 * for the website and the app: no question before the start, no right answer
 * before the results are out. The caller has checked that it is published.
 */
export async function examView(studentId: string, exam: ExamLean): Promise<ExamView> {
  const id = String(exam._id);
  const open = await canAccessExam({ id: studentId, role: "STUDENT" }, exam);
  if (!open && exam.visibility === "STUDENTS") throw new ExamNotFoundError("Exam not found.");
  const sub = !open ? null : exam.type === "ESSAY" ? await findSubmission(id, studentId) : await myAttempt(id, studentId);
  const now = new Date();
  const lines = linesOf(exam);
  const base = {
    id,
    title: exam.title,
    type: exam.type as ExamView["type"],
    month: exam.visibility === "PAID" ? (exam.month ?? null) : null,
    forYou: exam.visibility === "STUDENTS",
    instructions: exam.instructions ?? "",
    durationMinutes: exam.durationMinutes,
    totalMarks: lines.length ? sheetTotal(lines) : (exam.totalMarks ?? 0),
    questionCount: lines.length,
    opensAt: exam.opensAt?.toISOString() ?? null,
    closesAt: exam.closesAt?.toISOString() ?? null,
    serverNow: now.toISOString(),
  };

  if (!open) return { ...base, instructions: "", state: "LOCKED", pay: await payFor(studentId, exam) };

  if (exam.type === "ESSAY") {
    if (!sub) return { ...base, state: "ESSAY", sent: null };
    const marked = sub.status !== "GRADED" ? null : {
      score: sub.score ?? 0,
      totalMarks: sub.totalMarks ?? 0,
      percent: percent(sub.score, sub.totalMarks) ?? 0,
      feedback: sub.teacherFeedback ?? "",
      pages: sub.correctedImageR2Keys?.length ?? 0,
    };
    return { ...base, state: "ESSAY", sent: { submissionId: String(sub._id), pages: [...(sub.essayImageR2Keys ?? [])], marked } };
  }

  if (!sub) {
    const minutes = Math.max(1, Math.floor((sheetDeadline(now, exam.durationMinutes, exam.closesAt).getTime() - now.getTime()) / 60_000));
    return { ...base, state: "NOT_STARTED", phase: sheetPhase(exam, now), minutes };
  }

  const answers = readAnswers(sub);
  const sections = sectionsOf(exam);
  if (sub.status === "IN_PROGRESS") {
    return { ...base, state: "IN_PROGRESS", deadline: sub.deadlineAt!.toISOString(), answers, questions: lines.map((q, i) => asked(exam, q, i)), sections };
  }

  // An MCQ paper shows its choice questions at once, even while written answers wait.
  const released = resultsReleased(exam, now);
  if (!released || (exam.type === "SHEET" && sub.status !== "GRADED")) {
    return { ...base, state: "SENT", answered: answers.filter((a) => a.selected.length || a.text.trim()).length, released };
  }

  const marks = gradeSheet(lines, answers, writtenMarksOf(sub));
  return {
    ...base,
    state: "RESULTS",
    score: marks.score,
    totalMarks: marks.totalMarks,
    percent: percent(marks.score, marks.totalMarks) ?? 0,
    complete: marks.complete,
    feedback: sub.teacherFeedback ?? "",
    answers,
    questions: lines.map((q, i) => ({
      ...asked(exam, q, i),
      correct: q.correct,
      explanation: exam.type === "MCQ" ? (exam.questions[i].explanation ?? "") : q.modelAnswer,
      line: marks.lines[i],
    })),
    sections,
  };
}

/** The card that opens a locked paper: for the student's own batch when it belongs to several. */
async function payFor(studentId: string, exam: ExamLean) {
  const { month } = exam;
  if (!month || !payableMonths().includes(month)) return null;
  const batchIds = batchIdsOf(exam);
  const card = batchIds.length > 1 ? await StudentCard.findOne({ studentId, batchId: { $in: batchIds } }, { batchId: 1 }).sort({ month: -1 }).lean() : null;
  return { batchId: card ? String(card.batchId) : batchIds[0], month };
}

/** The view of a paper by id; a draft or unknown paper is "not found". */
export async function studentExam(studentId: string, examId: string): Promise<ExamView> {
  const exam = await loadExam(examId);
  if (!exam?.isPublished) throw new ExamNotFoundError("Exam not found.");
  return examView(studentId, exam);
}

/** A question without its answer. Fields are named one by one, so a new one can't leak. */
function asked(exam: ExamLean, q: SheetQuestion, i: number): ExamQuestion {
  const stored = exam.type === "MCQ" ? exam.questions[i] : null;
  return {
    kind: q.kind,
    optionCount: q.optionCount,
    marks: q.marks,
    ...(q.space ? { space: q.space } : {}),
    text: stored?.questionText ?? "",
    options: stored && q.kind !== "WRITTEN" ? [...stored.options] : [],
    hasImage: Boolean(stored?.questionImageR2Key),
  };
}

function stateOf(r: StudentExamRow): ExamRow["state"] {
  if (!r.unlocked) return "LOCKED";
  if (r.status === "GRADED") return "MARKED";
  if (r.status === "SUBMITTED") return "SENT";
  if (r.status === "IN_PROGRESS") return "IN_PROGRESS";
  if (isMissed(r)) return "MISSED";
  return r.phase === "BEFORE" ? "NOT_OPEN" : "TO_DO";
}

export function examRow(r: StudentExamRow): ExamRow {
  return {
    id: r.id,
    title: r.title,
    type: r.type,
    batchTitle: r.visibility === "PAID" ? r.batchTitle : null,
    month: r.visibility === "PAID" ? r.month : null,
    forYou: r.visibility === "STUDENTS",
    durationMinutes: r.durationMinutes,
    totalMarks: r.totalMarks,
    state: stateOf(r),
    opensAt: r.opensAt?.toISOString() ?? null,
    closesAt: r.closesAt?.toISOString() ?? null,
    score: r.score,
    percent: r.percent,
  };
}
