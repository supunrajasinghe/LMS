/**
 * What /api/v1 sends to the student app (plan 0001 D-44). Pure: this file is
 * copied into the app by `npm run app:sync`. Dates are ISO strings.
 */
import type { ExamType } from "@/lib/exams/constants";
import type { SheetAnswer, SheetKind, SheetLine, SheetSection, WritingSpace } from "@/lib/exams/sheet";
import type { Lang } from "@/lib/i18n";
import type { MaterialType } from "@/lib/materials/constants";

/** TIME_UP: an answer arrived after the paper's clock ran out. */
export type ApiErrorCode = "BAD_REQUEST" | "INVALID" | "SIGNED_OUT" | "FORBIDDEN" | "NOT_FOUND" | "TIME_UP" | "TOO_MANY" | "ERROR";

export type ApiErrorBody = {
  code: ApiErrorCode;
  /** English; the app translates it with translateMessage(). Empty when `fields` says it all. */
  message: string;
  fields?: Record<string, string>;
  /** Sign-up only: the form to show next. */
  step?: "details" | "code";
  sentTo?: string;
};

export type ApiResponse<T> = { data: T; error?: undefined } | { data?: undefined; error: ApiErrorBody };

export type AppConfig = {
  /** Full and short institute name. */
  name: string;
  shortName: string;
  contact: { phone: string; whatsapp: string };
  /** Older app versions must update before they can go on. */
  minAppVersion: string;
  /** The version offered at /app, if any: older ones are told about it. */
  latestAppVersion: string | null;
};

export type Me = {
  id: string;
  name: string;
  studentCode: string | null;
  /** For display, e.g. "077 123 4567". */
  mobile: string;
  /** null when the student signed up with a mobile only. */
  email: string | null;
  school: string | null;
  district: string | null;
  examYear: string | null;
  /** Picked on the website or in the app; null when never picked. */
  lang: Lang | null;
};

export type Session = { token: string };

/* ---------- home and classes ---------- */

export type Announcement = { id: string; title: string; body: string; batchTitle: string | null; createdAt: string };

export type Home = {
  name: string;
  studentCode: string | null;
  month: string;
  stats: { enrolledBatches: number; activeThisMonth: number; toDo: number; averagePercent: number | null };
  /** This month's cards, any status. */
  cards: { batchId: string; title: string; status: MonthStatus }[];
  toDo: ExamRow[];
  results: ExamRow[];
  announcements: Announcement[];
};

export type MonthStatus = "ACTIVE" | "PENDING" | "EXPIRED" | "LOCKED";

export type ClassBatch = {
  id: string;
  title: string;
  examYear: string;
  monthlyFee: number;
  /** The student has a card for it, or it is for their A/L year. */
  mine: boolean;
  months: { month: string; status: MonthStatus; items: number }[];
};

export type Lesson = { id: string; title: string; description: string; videoUrl: string | null };
export type ClassFile = { id: string; title: string; type: MaterialType; fileSize: number | null; hasFile: boolean };

/** Given to this student by name, no card needed (D-49). */
export type GivenMaterials = { lessons: Lesson[]; files: ClassFile[] };

/** Without an active card only the number of items is told. */
export type ClassMonth = { batchTitle: string; month: string } & (
  | { locked: true; items: number; waiting: boolean; payable: boolean }
  | {
      locked: false;
      lessons: Lesson[];
      exams: ExamRow[];
      files: ClassFile[];
    }
);

export type FreeMaterial = {
  id: string;
  title: string;
  description: string;
  type: MaterialType;
  year: string | null;
  fileSize: number | null;
  hasFile: boolean;
  videoUrl: string | null;
};
export type FreeMaterials = { items: FreeMaterial[]; years: string[] };

/** A link that works for five minutes. The app opens PDFs and images itself. */
export type FileLink = { url: string; type: "pdf" | "image" | "other"; fileName: string | null };

/* ---------- exams ---------- */

export type ExamState = "LOCKED" | "NOT_OPEN" | "TO_DO" | "IN_PROGRESS" | "SENT" | "MARKED" | "MISSED";

export type ExamRow = {
  id: string;
  title: string;
  type: ExamType;
  /** null for a free paper. */
  batchTitle: string | null;
  month: string | null;
  /** Given to this student by name, not to a batch (D-48). */
  forYou: boolean;
  durationMinutes: number;
  totalMarks: number;
  state: ExamState;
  opensAt: string | null;
  closesAt: string | null;
  score: number | null;
  percent: number | null;
};

/** A question while the paper is being answered: never its answer. */
export type ExamQuestion = {
  kind: SheetKind;
  optionCount: number;
  marks: number;
  /** Written questions of an answer sheet. */
  space?: WritingSpace;
  /** Empty on an answer sheet: its questions are not in the app. */
  text: string;
  options: string[];
  hasImage: boolean;
};
export type MarkedQuestion = ExamQuestion & { correct: number[]; explanation: string; line: SheetLine };

/** What a student may know about a paper at this moment. */
export type ExamView = {
  id: string;
  title: string;
  type: ExamType;
  /** null for a free paper and for one given by name. */
  month: string | null;
  forYou: boolean;
  instructions: string;
  durationMinutes: number;
  totalMarks: number;
  questionCount: number;
  opensAt: string | null;
  closesAt: string | null;
  /** The clock that counts; compare the phone's with it. */
  serverNow: string;
} & (
  | { state: "LOCKED"; pay: { batchId: string; month: string } | null }
  | {
      state: "ESSAY";
      /** `pages`: the uploads sent so far, in order. */
      sent: { submissionId: string; pages: string[]; marked: { score: number; totalMarks: number; percent: number; feedback: string; pages: number } | null } | null;
    }
  | { state: "NOT_STARTED"; phase: "BEFORE" | "OPEN" | "CLOSED"; minutes: number }
  | { state: "IN_PROGRESS"; deadline: string; answers: SheetAnswer[]; questions: ExamQuestion[]; sections: SheetSection[] }
  | { state: "SENT"; answered: number; released: boolean }
  | { state: "RESULTS"; score: number; totalMarks: number; percent: number; complete: boolean; feedback: string; answers: SheetAnswer[]; questions: MarkedQuestion[]; sections: SheetSection[] }
);

/* ---------- payments ---------- */

export type PaymentItem = {
  id: string;
  batchTitle: string;
  month: string;
  amount: number;
  method: "BANK_SLIP" | "CASH" | "PAYHERE";
  status: "PENDING" | "COMPLETED" | "REJECTED";
  hasSlip: boolean;
  rejectionReason: string | null;
  createdAt: string;
  refunded: boolean;
  refundNote: string | null;
};

export type Payments = {
  batches: { id: string; title: string; monthlyFee: number }[];
  /** Months that can be the first one paid for. */
  months: string[];
  cards: { batchId: string; month: string; status: MonthStatus }[];
  bank: { bank: string; branch: string; accountName: string; accountNumber: string };
  studentCode: string | null;
  history: PaymentItem[];
};
