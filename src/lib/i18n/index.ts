/**
 * Language of the public pages and the student area (plan 0001 D-35, D-50).
 * English by default; Sinhala when the `lms_lang` cookie says so. No URL prefix.
 */
import { en, type Dict } from "./en";
import { si } from "./si";

export type Lang = "en" | "si";
export type { Dict };

export const LANG_COOKIE = "lms_lang";
export const LANG_COOKIE_AGE = 365 * 24 * 60 * 60;
export const LANGS: Lang[] = ["en", "si"];

export function toLang(v: unknown): Lang {
  return v === "si" ? "si" : "en";
}

export const DICTS: Record<Lang, Dict> = { en, si };

/**
 * Server messages (form errors, toasts) arrive in English. A known one is
 * shown in Sinhala; anything else stays as sent (D-35: deeper service
 * errors are English for now).
 */
export function translateMessage(dict: Dict, message: string): string;
export function translateMessage(dict: Dict, message: string | undefined): string | undefined;
export function translateMessage(dict: Dict, message: string | undefined): string | undefined {
  if (!message) return message;
  const exact = dict.messages.exact[message];
  if (exact) return exact;
  for (const [re, fn] of dict.messages.patterns) {
    const m = message.match(re);
    if (m) return fn(...m.slice(1));
  }
  return message;
}
