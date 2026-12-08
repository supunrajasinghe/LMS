/**
 * Student profile fields shared by the sign-up form, its server action and
 * Better Auth. Pure: safe to import from client components.
 */
export const ROLES = ["STUDENT", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const DISTRICTS = [
  "Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha",
  "Hambantota", "Jaffna", "Kalutara", "Kandy", "Kegalle", "Kilinochchi", "Kurunegala",
  "Mannar", "Matale", "Matara", "Monaragala", "Mullaitivu", "Nuwara Eliya", "Polonnaruwa",
  "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya",
] as const;

/** A/L exam years a new student can pick: this year and the next three. */
export function examYearOptions(now = new Date()): string[] {
  const year = now.getFullYear();
  return [0, 1, 2, 3].map((i) => String(year + i));
}

/** Where each role lands after signing in. */
export function homeFor(role: string | null | undefined): "/admin" | "/dashboard" {
  return role === "ADMIN" ? "/admin" : "/dashboard";
}

/**
 * Sri Lankan mobile → E.164 (`+947XXXXXXXX`), or null. Accepts 07X…, 7X…,
 * 947X…, +947X…, with spaces or dashes.
 */
export function normalizeSriLankaMobile(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, "").replace(/^\+/, "");
  let local: string;
  if (/^94\d{9}$/.test(digits)) local = digits.slice(2);
  else if (/^0\d{9}$/.test(digits)) local = digits.slice(1);
  else if (/^\d{9}$/.test(digits)) local = digits;
  else return null;
  return /^7[01245678]\d{7}$/.test(local) ? `+94${local}` : null;
}

export function isSriLankaMobileE164(value: string): boolean {
  return /^\+947[01245678]\d{7}$/.test(value);
}

/** `+94771234567` → `077 123 4567` for display. */
export function formatMobile(e164: string | null | undefined): string {
  if (!e164 || !isSriLankaMobileE164(e164)) return e164 ?? "";
  const local = `0${e164.slice(3)}`;
  return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

/** Better Auth needs an email; students who sign up with a mobile only get this (plan 0001 D-4). */
const PLACEHOLDER_DOMAIN = "phone.lms.invalid";

export function placeholderEmailFor(e164: string): string {
  return `${e164.replace(/^\+/, "")}@${PLACEHOLDER_DOMAIN}`;
}

export function isPlaceholderEmail(email: string | null | undefined): boolean {
  return Boolean(email?.endsWith(`@${PLACEHOLDER_DOMAIN}`));
}
