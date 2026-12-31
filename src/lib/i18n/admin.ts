/**
 * Text of the teacher area (plan 0001 D-53). The English sentence is the key,
 * so a page reads as English and a sentence without Sinhala fails `tsc`.
 * Pure: safe for client components, but not shared with the student app.
 */
import { colomboDate, dayMonth } from "@/lib/months";
import { adminSi } from "./admin-si";
import type { Lang } from ".";

export type AdminText = keyof typeof adminSi;
type Vars = Record<string, string | number>;
export type Tr = ((text: AdminText, vars?: Vars) => string) & { readonly lang: Lang };

const make = (lang: Lang): Tr =>
  Object.assign(
    (text: AdminText, vars: Vars = {}) => (lang === "si" ? adminSi[text] : text).replace(/\{(\w+)\}/g, (all, k: string) => String(vars[k] ?? all)),
    { lang },
  );
const TR: Record<Lang, Tr> = { en: make("en"), si: make("si") };

/** `tr("Edit {title}", { title })` in one language; `tr.lang` is for month names. */
export function adminText(lang: Lang): Tr {
  return TR[lang];
}

/** "8 Dec 2026" / "2026 දෙසැ 8" in Asia/Colombo. */
export function dateLabel(date: Date, lang: Lang): string {
  if (lang === "si") return `${colomboDate(date).slice(0, 4)} ${dayMonth(date, lang)}`;
  return new Intl.DateTimeFormat("en-LK", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Colombo" }).format(date);
}

/** A ready-made reason is saved in English, so each reader gets it in their own language; typed text stays as typed. */
export function presetInEnglish(tr: Tr, presets: AdminText[], text: string): string {
  return presets.find((p) => tr(p) === text.trim()) ?? text;
}
