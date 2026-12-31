/** Marking rules for answer sheets and MCQ papers (plan 0001 D-38 – D-42). Pure: client-safe. */
import { SUBMIT_GRACE_SECONDS } from "./constants";

export const SHEET_KINDS = ["SINGLE", "MULTI", "WRITTEN"] as const;
export type SheetKind = (typeof SHEET_KINDS)[number];

export const MAX_SHEET_QUESTIONS = 100;
export const MAX_SECTIONS = 20;
/** About five handwritten pages. */
export const MAX_WRITTEN_LENGTH = 10_000;

/** How much room a written answer starts with; the box still grows while typing (D-43). */
export const WRITING_SPACES = ["SHORT", "MEDIUM", "LONG"] as const;
export type WritingSpace = (typeof WRITING_SPACES)[number];

/** Options are numbered from 1, as printed A/L papers number them (MCQ papers in the app use letters). */
export const optionLabel = (option: number) => String(option + 1);

export type SheetQuestion = {
  kind: SheetKind;
  /** 0 for a written question. */
  optionCount: number;
  marks: number;
  /** Right options; empty until the teacher enters the key. */
  correct: number[];
  /** Written questions: shown to the teacher while marking and to students with their results. */
  modelAnswer: string;
  /** Written questions of an answer sheet. */
  space?: WritingSpace;
};
/** A named part of an answer sheet, from question index `start` to the next section (D-43). */
export type SheetSection = { title: string; start: number };
export type SheetAnswer = { questionIndex: number; selected: number[]; text: string };
export type WrittenMark = { questionIndex: number; marks: number };

export type SheetLine = {
  /** NO_KEY: the key is missing. TO_MARK: a written answer without marks. MARKED: a written answer with marks. */
  state: "RIGHT" | "WRONG" | "BLANK" | "NO_KEY" | "TO_MARK" | "MARKED";
  /** null while NO_KEY or TO_MARK. */
  marks: number | null;
};

export type LineResult = "RIGHT" | "PARTLY" | "WRONG" | "BLANK" | "WAITING";

/** What one question came to, for the student: a written answer can be partly right. */
export function lineResult(line: SheetLine, outOf: number): LineResult {
  if (line.marks === null) return "WAITING";
  if (line.state === "BLANK") return "BLANK";
  return line.marks >= outOf ? "RIGHT" : line.marks > 0 ? "PARTLY" : "WRONG";
}

/** How many questions came to each result. */
export function countResults(questions: { line: SheetLine; marks: number }[]): Record<LineResult, number> {
  const counts = { RIGHT: 0, PARTLY: 0, WRONG: 0, BLANK: 0, WAITING: 0 };
  for (const q of questions) counts[lineResult(q.line, q.marks)]++;
  return counts;
}

/** Marked, and not full marks. */
export const toRevise = (result: LineResult) => result !== "RIGHT" && result !== "WAITING";

/** Halves and thirds add up without 0.30000000000000004. */
const round2 = (n: number) => Math.round(n * 100) / 100;

export function sheetTotal(sheet: { marks: number }[]): number {
  return round2(sheet.reduce((n, q) => n + q.marks, 0));
}

/** Question numbers (from 1) that still have no right answer. */
export function missingKey(sheet: Pick<SheetQuestion, "kind" | "correct">[]): number[] {
  return sheet.flatMap((q, i) => (q.kind !== "WRITTEN" && q.correct.length === 0 ? [i + 1] : []));
}

/** The sheet cut at its sections, for headings. Questions before the first section get no title. */
export function sheetGroups<Q>(sections: SheetSection[], sheet: Q[]): { title: string; start: number; items: Q[] }[] {
  const cuts = sections.filter((s) => s.start >= 0 && s.start < sheet.length).sort((a, b) => a.start - b.start);
  if (cuts[0]?.start !== 0) cuts.unshift({ title: "", start: 0 });
  return cuts.map((s, i) => ({ ...s, items: sheet.slice(s.start, cuts[i + 1]?.start) }));
}

/** The parts locked once a student sat the paper: everything but the key (D-41). */
export function sameLayout(a: SheetQuestion[], b: SheetQuestion[]): boolean {
  return a.length === b.length && a.every((q, i) => q.kind === b[i].kind && q.optionCount === b[i].optionCount && q.marks === b[i].marks);
}

function sameSet(a: number[], b: number[]) {
  const s = new Set(a);
  return s.size === new Set(b).size && b.every((x) => s.has(x));
}

/** One question's mark: full marks only for exactly the right options (D-40). */
export function gradeSheetLine(q: SheetQuestion, answer: SheetAnswer | undefined, written: number | undefined): SheetLine {
  if (q.kind === "WRITTEN") {
    if (!answer?.text.trim()) return { state: "BLANK", marks: 0 };
    return written === undefined ? { state: "TO_MARK", marks: null } : { state: "MARKED", marks: written };
  }
  if (q.correct.length === 0) return { state: "NO_KEY", marks: null };
  if (!answer?.selected.length) return { state: "BLANK", marks: 0 };
  return sameSet(answer.selected, q.correct) ? { state: "RIGHT", marks: q.marks } : { state: "WRONG", marks: 0 };
}

export function gradeSheet(sheet: SheetQuestion[], answers: SheetAnswer[], writtenMarks: WrittenMark[]) {
  const answerBy = new Map(answers.map((a) => [a.questionIndex, a]));
  const marksBy = new Map(writtenMarks.map((m) => [m.questionIndex, m.marks]));
  const lines = sheet.map((q, i) => gradeSheetLine(q, answerBy.get(i), marksBy.get(i)));
  return {
    lines,
    score: round2(lines.reduce((n, l) => n + (l.marks ?? 0), 0)),
    totalMarks: sheetTotal(sheet),
    /** The score is final: the key is complete and every written answer is marked. */
    complete: lines.every((l) => l.marks !== null),
    needsMarking: lines.some((l) => l.state === "TO_MARK"),
  };
}

/** Tidies one incoming answer for its question, or null when it doesn't fit. */
export function cleanSheetAnswer(q: SheetQuestion, input: { selected: number[]; text: string }): { selected: number[]; text: string } | null {
  if (q.kind === "WRITTEN") return input.text.length > MAX_WRITTEN_LENGTH ? null : { selected: [], text: input.text };
  const selected = [...new Set(input.selected)].sort((a, b) => a - b);
  if (selected.some((o) => !Number.isInteger(o) || o < 0 || o >= q.optionCount)) return null;
  if (q.kind === "SINGLE" && selected.length > 1) return null;
  return { selected, text: "" };
}

type Window = { opensAt?: Date | null; closesAt?: Date | null };

export function sheetPhase(exam: Window, now = new Date()): "BEFORE" | "OPEN" | "CLOSED" {
  if (exam.opensAt && now < exam.opensAt) return "BEFORE";
  if (exam.closesAt && now >= exam.closesAt) return "CLOSED";
  return "OPEN";
}

/** Scores and the key are shown only once nobody can still be answering (D-39). */
export function resultsReleased(exam: Window, now = new Date()): boolean {
  return !exam.closesAt || now.getTime() >= exam.closesAt.getTime() + SUBMIT_GRACE_SECONDS * 1000;
}

/** The student's own deadline: the time limit, cut short by the closing time. */
export function sheetDeadline(start: Date, durationMinutes: number, closesAt?: Date | null): Date {
  const byLimit = start.getTime() + durationMinutes * 60_000;
  return new Date(closesAt ? Math.min(byLimit, closesAt.getTime()) : byLimit);
}

/** A stored MCQ question. Papers made before D-42 have only `correctOptionIndex`. */
type StoredQuestion = {
  kind?: string | null;
  options: string[];
  correctOptionIndex?: number | null;
  correctOptions?: number[] | null;
  marks?: number | null;
  explanation?: string | null;
};

/** An MCQ question as a line to mark. A written question's explanation is its model answer. */
export function questionLine(q: StoredQuestion): SheetQuestion {
  const kind = (q.kind ?? "SINGLE") as SheetKind;
  return {
    kind,
    optionCount: kind === "WRITTEN" ? 0 : q.options.length,
    marks: q.marks ?? 1,
    correct: kind === "SINGLE" ? (q.correctOptionIndex == null ? [] : [q.correctOptionIndex]) : kind === "MULTI" ? [...(q.correctOptions ?? [])] : [],
    modelAnswer: kind === "WRITTEN" ? (q.explanation ?? "") : "",
  };
}

type StoredAnswers = {
  /** Before D-42: one tapped option per question. */
  mcqAnswers?: { questionIndex: number; selectedOptionIndex: number }[] | null;
  sheetAnswers?: { questionIndex: number; selected?: number[] | null; text?: string | null }[] | null;
};

/** One answer per question; the newer format wins when a question has both. */
export function readAnswers(sub: StoredAnswers): SheetAnswer[] {
  const by = new Map<number, SheetAnswer>();
  for (const a of sub.mcqAnswers ?? []) by.set(a.questionIndex, { questionIndex: a.questionIndex, selected: [a.selectedOptionIndex], text: "" });
  for (const a of sub.sheetAnswers ?? []) by.set(a.questionIndex, { questionIndex: a.questionIndex, selected: [...(a.selected ?? [])], text: a.text ?? "" });
  return [...by.values()];
}
