/** Exam enums and limits. Pure: client-safe. */
export const EXAM_TYPES = ["MCQ", "ESSAY", "SHEET"] as const;
export type ExamType = (typeof EXAM_TYPES)[number];
/** Teacher-area names; the student area uses the dictionaries. */
export const EXAM_TYPE_LABELS: Record<ExamType, string> = { MCQ: "MCQ", ESSAY: "Essay", SHEET: "Answer sheet" };
/** Who can open a paper: every student, the card holders of its batches, or chosen students (plan 0001 D-48). */
export const EXAM_VISIBILITIES = ["PUBLIC", "PAID", "STUDENTS"] as const;
export type ExamVisibility = (typeof EXAM_VISIBILITIES)[number];
export const MAX_EXAM_BATCHES = 30;
export const MAX_EXAM_STUDENTS = 1000;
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
