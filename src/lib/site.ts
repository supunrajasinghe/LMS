/**
 * Institute details shown on public pages (plan 0001 D-28). Pure and
 * client-safe: these are the defaults, used until the owner saves their own
 * at /admin/settings. Server code reads the live values with getSite().
 */
export type ScheduleRow = { batch: string; day: string; time: string; mode: string };

export type NoticeKind = "slipApproved" | "slipRejected" | "cashRecorded" | "essayMarked";

export type SiteSettings = {
  name: string;
  tagline: string;
  /** Short line in the badge above the home page heading; empty hides it. */
  announcement: string;
  teacher: {
    name: string;
    title: string;
    subject: string;
    subjectSi: string;
    /** Public-bucket key of the teacher's photo (`site/…`), if any. */
    photoKey: string | null;
  };
  /** Ticked points on the home page teacher card. */
  highlights: string[];
  contact: { phone: string; whatsapp: string };
  /** Where students deposit the class fee. */
  bank: { bank: string; branch: string; accountName: string; accountNumber: string };
  schedule: ScheduleRow[];
  /** SMS notices to students (D-30), all off until the owner turns them on. */
  notices: Record<NoticeKind, boolean>;
};

export const MAX_SCHEDULE_ROWS = 8;
export const MAX_HIGHLIGHTS = 6;

export const NOTICE_LABELS: Record<NoticeKind, { label: string; hint: string }> = {
  slipApproved: { label: "Bank slip approved", hint: "“Your payment for … is approved. … is unlocked.”" },
  slipRejected: { label: "Bank slip rejected", hint: "Includes the reason you give." },
  cashRecorded: { label: "Cash payment recorded", hint: "A receipt when you mark a card paid in cash." },
  essayMarked: { label: "Essay marked", hint: "Tells the student their marks are ready." },
};

/**
 * "PoliLab - Academy of Political Science" → short "PoliLab", rest
 * "Academy of Political Science". The logo shows the rest smaller; SMS uses
 * only the short name so a code stays one plain message. A name without a
 * dash is all short.
 */
export function splitSiteName(name: string): { short: string; rest: string } {
  const m = /^(.+?)\s+[-–—]\s*(.+)$/.exec(name.trim());
  return m ? { short: m[1].trim(), rest: m[2].trim() } : { short: name.trim(), rest: "" };
}

export const siteDefaults: SiteSettings = {
  name: "PoliLab - Academy of Political Science",
  tagline: "A/L tuition, past papers and online exams in one place.",
  announcement: "2027 A/L Theory classes now enrolling",
  teacher: {
    name: "Mrs. Madhushi Abesekara",
    title: "B.A. (Special) in Political Science, Sabaragamuwa University · Master of Peace and Development Studies, University of Ruhuna",
    subject: "Political Science",
    subjectSi: "දේශපාලන විද්‍යාව",
    photoKey: null,
  },
  highlights: [
    "Full syllabus theory + revision",
    "Weekly MCQ papers with explanations",
    "Structured essays marked within a week",
    "Monthly card — pay only for the months you join",
  ],
  contact: { phone: "+94 77 123 4567", whatsapp: "94771234567" },
  bank: { bank: "Bank of Ceylon", branch: "Maharagama", accountName: "K. Perera", accountNumber: "0001234567" },
  schedule: [
    { batch: "2027 A/L Theory", day: "Saturday", time: "8.00 am – 12.00 pm", mode: "Hall + Online" },
    { batch: "2026 A/L Revision", day: "Sunday", time: "1.30 pm – 5.30 pm", mode: "Online (Zoom)" },
    { batch: "2028 A/L Theory", day: "Wednesday", time: "3.30 pm – 6.30 pm", mode: "Hall" },
  ],
  notices: { slipApproved: false, slipRejected: false, cashRecorded: false, essayMarked: false },
};
