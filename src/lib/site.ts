/**
 * Institute details shown on public pages (plan 0001 D-28). Pure and
 * client-safe: these are the defaults, used until the owner saves their own
 * at /admin/settings. Server code reads the live values with getSite().
 *
 * `…Si` fields are the Sinhala version of the one before it (D-51), empty when
 * there is none. Pages use localizeSite(), which falls back to English.
 */
export type ScheduleRow = {
  batch: string;
  batchSi: string;
  day: string;
  daySi: string;
  time: string;
  timeSi: string;
  mode: string;
  modeSi: string;
};

export type NoticeKind = "slipApproved" | "slipRejected" | "cashRecorded" | "essayMarked";

export type SiteSettings = {
  name: string;
  tagline: string;
  taglineSi: string;
  /** Short line in the badge above the home page heading; empty hides it. */
  announcement: string;
  announcementSi: string;
  teacher: {
    name: string;
    nameSi: string;
    title: string;
    titleSi: string;
    subject: string;
    subjectSi: string;
    /** Public-bucket key of the teacher's photo (`site/…`), if any. */
    photoKey: string | null;
  };
  /** Ticked points on the home page teacher card. */
  highlights: string[];
  /** Same order and length as `highlights`. */
  highlightsSi: string[];
  contact: { phone: string; whatsapp: string };
  /** Where students deposit the class fee. */
  bank: { bank: string; branch: string; accountName: string; accountNumber: string };
  schedule: ScheduleRow[];
  /** SMS notices to students (D-30), all off until the owner turns them on. */
  notices: Record<NoticeKind, boolean>;
};

export const MAX_SCHEDULE_ROWS = 8;
export const MAX_HIGHLIGHTS = 6;

export const NOTICE_LABELS = {
  slipApproved: { label: "Bank slip approved", hint: "“Your payment for … is approved. … is unlocked.”" },
  slipRejected: { label: "Bank slip rejected", hint: "Includes the reason you give." },
  cashRecorded: { label: "Cash payment recorded", hint: "A receipt when you mark a card paid in cash." },
  essayMarked: { label: "Essay marked", hint: "Tells the student their marks are ready." },
} as const satisfies Record<NoticeKind, { label: string; hint: string }>;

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
  taglineSi: "උසස් පෙළ පන්ති, පසුගිය ප්‍රශ්න පත්‍ර සහ ඔන්ලයින් විභාග එකම තැනක.",
  announcement: "2027 A/L Theory classes now enrolling",
  announcementSi: "2027 උසස් පෙළ න්‍යාය පන්ති සඳහා දැන් ලියාපදිංචි වන්න",
  teacher: {
    name: "Mrs. Madhushi Abesekara",
    nameSi: "",
    title: "B.A. (Hons) in Political Science, Sabaragamuwa University · Master of Peace and Development Studies, University of Ruhuna",
    titleSi: "",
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
  highlightsSi: [
    "සම්පූර්ණ විෂය නිර්දේශය: න්‍යාය සහ පුනරීක්ෂණ",
    "පැහැදිලි කිරීම් සහිත සතිපතා බහුවරණ ප්‍රශ්න පත්‍ර",
    "සතියක් ඇතුළත ලකුණු කරන ව්‍යුහගත රචනා",
    "මාසික කාඩ්පත: ඔබ එක් වන මාසවලට පමණක් ගෙවන්න",
  ],
  contact: { phone: "+94 77 123 4567", whatsapp: "94771234567" },
  bank: { bank: "Bank of Ceylon", branch: "Maharagama", accountName: "K. Perera", accountNumber: "0001234567" },
  schedule: [
    {
      batch: "2027 A/L Theory", batchSi: "2027 උසස් පෙළ න්‍යාය", day: "Saturday", daySi: "සෙනසුරාදා",
      time: "8.00 am – 12.00 pm", timeSi: "පෙ.ව. 8.00 – ප.ව. 12.00", mode: "Hall + Online", modeSi: "ශාලාව + ඔන්ලයින්",
    },
    {
      batch: "2026 A/L Revision", batchSi: "2026 උසස් පෙළ පුනරීක්ෂණ", day: "Sunday", daySi: "ඉරිදා",
      time: "1.30 pm – 5.30 pm", timeSi: "ප.ව. 1.30 – 5.30", mode: "Online (Zoom)", modeSi: "ඔන්ලයින් (Zoom)",
    },
    {
      batch: "2028 A/L Theory", batchSi: "2028 උසස් පෙළ න්‍යාය", day: "Wednesday", daySi: "බදාදා",
      time: "3.30 pm – 6.30 pm", timeSi: "ප.ව. 3.30 – 6.30", mode: "Hall", modeSi: "ශාලාව",
    },
  ],
  notices: { slipApproved: false, slipRejected: false, cashRecorded: false, essayMarked: false },
};

/**
 * Saved settings over the defaults. A Sinhala text that was never saved stays
 * empty: the default one would translate the default English, not the owner's.
 */
export function mergeSite(saved: Partial<SiteSettings> | undefined): SiteSettings {
  const d = siteDefaults;
  if (!saved) return d;
  const highlights = saved.highlights ?? d.highlights;
  const highlightsSi = saved.highlights ? saved.highlightsSi : d.highlightsSi;
  return {
    ...d,
    ...saved,
    taglineSi: saved.taglineSi ?? "",
    announcementSi: saved.announcementSi ?? "",
    teacher: { ...d.teacher, ...saved.teacher },
    contact: { ...d.contact, ...saved.contact },
    bank: { ...d.bank, ...saved.bank },
    notices: { ...d.notices, ...saved.notices },
    highlights,
    highlightsSi: highlights.map((_, i) => highlightsSi?.[i] ?? ""),
    schedule: (saved.schedule ?? d.schedule).map((r) => ({ ...r, batchSi: r.batchSi ?? "", daySi: r.daySi ?? "", timeSi: r.timeSi ?? "", modeSi: r.modeSi ?? "" })),
  };
}

/** The settings as a page in `lang` shows them: Sinhala where the owner wrote it, English elsewhere. */
export function localizeSite(site: SiteSettings, lang: "en" | "si"): SiteSettings {
  if (lang !== "si") return site;
  const t = site.teacher;
  return {
    ...site,
    tagline: site.taglineSi || site.tagline,
    // An emptied English badge hides it in both languages.
    announcement: site.announcement && (site.announcementSi || site.announcement),
    teacher: { ...t, name: t.nameSi || t.name, title: t.titleSi || t.title, subject: t.subjectSi || t.subject },
    highlights: site.highlights.map((h, i) => site.highlightsSi[i] || h),
    schedule: site.schedule.map((r) => ({
      ...r,
      batch: r.batchSi || r.batch,
      day: r.daySi || r.day,
      time: r.timeSi || r.time,
      mode: r.modeSi || r.mode,
    })),
  };
}
