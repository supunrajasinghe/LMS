/** Pure parts of the code store (D-25), unit tested. */
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { SmsPurpose } from "./types";

export const CODE_TTL_MS = 10 * 60_000;
export const RESEND_AFTER_MS = 60_000;
export const MAX_ATTEMPTS = 5;
/** A verified sign-up code must be used within this long. */
export const VERIFIED_USE_MS = 15 * 60_000;

export function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashCode(secret: string, purpose: SmsPurpose, phone: string, code: string): string {
  return createHmac("sha256", secret).update(`${purpose}:${phone}:${code}`).digest("hex");
}

export function codeMatches(secret: string, purpose: SmsPurpose, phone: string, code: string, stored: string): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  const a = Buffer.from(hashCode(secret, purpose, phone, code));
  const b = Buffer.from(stored);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Plain GSM-7 text, under 70 characters, so it is one cheap segment. */
export function codeText(appName: string, purpose: SmsPurpose, code: string): string {
  return purpose === "reset"
    ? `${appName} password reset code: ${code}. Valid 10 min.`
    : `${appName} code: ${code}. Valid 10 min. Don't share it.`;
}
