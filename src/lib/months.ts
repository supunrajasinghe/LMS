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

const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "December 2026, January 2027" inside a server message, in Sinhala. */
export function monthNamesSi(text: string): string {
  return text.replace(/\b([A-Z][a-z]+) (\d{4})\b/g, (all, name: string, y: string) => {
    const i = EN_MONTHS.indexOf(name);
    return i < 0 ? all : `${y} ${SI_MONTHS[i]}`;
  });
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

const pad2 = (n: number) => String(n).padStart(2, "0");
/** The Colombo wall clock as a Date whose UTC parts read as local time (UTC+5:30, no DST). */
const colomboClock = (date: Date) => new Date(date.getTime() + 5.5 * 3600_000);

/** "31 Dec, 9.00 am" / "දෙසැ 31, පෙ.ව. 9.00" in Asia/Colombo. */
export function dateTimeLabel(date: Date, lang: "en" | "si" = "en"): string {
  const c = colomboClock(date);
  const h = c.getUTCHours();
  const time = `${h % 12 || 12}.${pad2(c.getUTCMinutes())}`;
  return lang === "si" ? `${dayMonth(date, "si")}, ${h < 12 ? "පෙ.ව." : "ප.ව."} ${time}` : `${dayMonth(date)}, ${time} ${h < 12 ? "am" : "pm"}`;
}

/** Value for <input type="datetime-local">, in Colombo time. */
export function toDateTimeInput(date: Date | null | undefined): string {
  return date ? colomboClock(date).toISOString().slice(0, 16) : "";
}

/** Reads a datetime-local value as Colombo time; null when it isn't one. */
export function fromDateTimeInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+05:30`);
  return Number.isNaN(date.getTime()) ? null : date;
}
