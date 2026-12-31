/** Exam enums and limits. Pure: client-safe. */
export const EXAM_TYPES = ["MCQ", "ESSAY", "SHEET"] as const;
export type ExamType = (typeof EXAM_TYPES)[number];
/** Teacher-area names; the student area uses the dictionaries. */
export const EXAM_TYPE_LABELS = { MCQ: "MCQ", ESSAY: "Essay", SHEET: "Answer sheet" } as const satisfies Record<ExamType, string>;
export const SUBMISSION_STATUSES = ["IN_PROGRESS", "SUBMITTED", "GRADED"] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const MAX_QUESTIONS = 100;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;
export const MAX_ANSWER_PHOTOS = 20;
export const MAX_CORRECTED_PHOTOS = 20;
/** An essay answer is photos or one scanned PDF (plan 0001 D-31). */
export const MAX_ANSWER_PDF_MB = 20;
export const isPdfKey = (key: string) => key.toLowerCase().endsWith(".pdf");
/** Extra seconds after the timer for a slow phone's final save (plan 0001 D-18). */
export const SUBMIT_GRACE_SECONDS = 30;

export const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"];

/** Filter for work waiting for the teacher: essays, and answer sheets with written answers (plan 0001 D-40). */
export const TO_MARK = { status: "SUBMITTED", needsMarking: { $ne: false } } as const;

/** Time left as 18:05 or 1:02:09. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${two(m)}` : m}:${two(s % 60)}`;
}

/** The exam clock turns amber in the last 5 minutes and red in the last one. */
export const timeLevel = (ms: number): "CALM" | "LOW" | "LAST" => (ms > 5 * 60_000 ? "CALM" : ms > 60_000 ? "LOW" : "LAST");
