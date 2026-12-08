/** Exam enums and limits. Pure: client-safe. */
export const EXAM_TYPES = ["MCQ", "ESSAY"] as const;
export type ExamType = (typeof EXAM_TYPES)[number];
export const SUBMISSION_STATUSES = ["IN_PROGRESS", "SUBMITTED", "GRADED"] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const MAX_QUESTIONS = 100;
export const MIN_OPTIONS = 4;
export const MAX_OPTIONS = 5;
export const MAX_ANSWER_PHOTOS = 20;
export const MAX_CORRECTED_PHOTOS = 20;
/** Extra seconds after the timer for a slow phone's final save (plan 0001 D-18). */
export const SUBMIT_GRACE_SECONDS = 30;

export const OPTION_LETTERS = ["A", "B", "C", "D", "E"];
