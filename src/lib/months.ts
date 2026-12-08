/**
 * Month keys are "YYYY-MM" in Asia/Colombo time (plan 0001 D-12). Pure.
 */
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isMonthKey(v: unknown): v is string {
  return typeof v === "string" && MONTH_RE.test(v);
}

export function currentMonth(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit" }).formatToParts(now);
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  return `${y}-${m}`;
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

/**
 * Sinhala month names (D-35), from a table rather than Intl: many phone
 * browsers ship without Sinhala locale data, and the server and the browser
 * must print the same text.
 */
const SI_MONTHS = ["ජනවාරි", "පෙබරවාරි", "මාර්තු", "අප්‍රේල්", "මැයි", "ජූනි", "ජූලි", "අගෝස්තු", "සැප්තැම්බර්", "ඔක්තෝබර්", "නොවැම්බර්", "දෙසැම්බර්"];
const SI_MONTHS_SHORT = ["ජන", "පෙබ", "මාර්තු", "අප්‍රේල්", "මැයි", "ජූනි", "ජූලි", "අගෝ", "සැප්", "ඔක්", "නොවැ", "දෙසැ"];

/** `lang` "si" gives Sinhala month names (D-35); SMS text always uses English. */
export function monthLabel(month: string, style: "long" | "short" = "long", lang: "en" | "si" = "en"): string {
  const [y, m] = month.split("-").map(Number);
  if (lang === "si") return `${y} ${(style === "long" ? SI_MONTHS : SI_MONTHS_SHORT)[m - 1]}`;
  return new Intl.DateTimeFormat("en-LK", { month: style, year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
}

/** "8 Dec" / "දෙසැ 8" in Asia/Colombo. */
export function dayMonth(date: Date, lang: "en" | "si" = "en"): string {
  if (lang === "si") {
    const [, m, d] = colomboDate(date).split("-").map(Number);
    return `${SI_MONTHS_SHORT[m - 1]} ${d}`;
  }
  return new Intl.DateTimeFormat("en-LK", { day: "numeric", month: "short", timeZone: "Asia/Colombo" }).format(date);
}

/** Months a student may pay for: last month, this month and the next two. */
export function payableMonths(now = new Date()): string[] {
  const cur = currentMonth(now);
  return [-1, 0, 1, 2].map((d) => addMonths(cur, d));
}

/** UTC instants bounding a Colombo month (Colombo is UTC+5:30, no DST). */
export function monthRange(month: string): { start: Date; end: Date } {
  const [y, m] = month.split("-").map(Number);
  const offset = 5.5 * 60 * 60 * 1000;
  return {
    start: new Date(Date.UTC(y, m - 1, 1) - offset),
    end: new Date(Date.UTC(y, m, 1) - offset),
  };
}

/** Most months one payment may cover (D-29). */
export const MAX_MONTHS_PER_PAYMENT = 6;

/** `count` consecutive month keys starting at `start`. */
export function monthSpan(start: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addMonths(start, i));
}

/** "January 2027", or "Jan 2027 to Mar 2027" for consecutive months (plain ASCII: fits SMS). */
export function monthsText(months: string[], lang: "en" | "si" = "en"): string {
  const sorted = [...months].sort();
  if (sorted.length <= 1) return monthLabel(sorted[0] ?? "", "long", lang);
  const [a, b] = [monthLabel(sorted[0], "short", lang), monthLabel(sorted[sorted.length - 1], "short", lang)];
  return lang === "si" ? `${a} සිට ${b} දක්වා` : `${a} to ${b}`;
}

export function formatLkr(amount: number): string {
  return `Rs ${amount.toLocaleString("en-LK")}`;
}

/** "YYYY-MM-DD" in Asia/Colombo. */
export function colomboDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
