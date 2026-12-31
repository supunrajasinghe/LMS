/**
 * Validation for /admin/settings (plan 0001 D-28). Pure: shared by the form
 * and the server action.
 */
import { z } from "zod";
import { MAX_HIGHLIGHTS, MAX_SCHEDULE_ROWS } from "@/lib/site";

const text = (max: number, label: string) => z.string().trim().min(1, `Enter ${label}`).max(max, `Keep ${label} under ${max} characters`);
const optional = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters`);

/** Sinhala version of a field: never required (D-51). */
const sinhala = (max: number) => optional(max).default("");

export const siteSchema = z.object({
  name: text(40, "the institute name"),
  tagline: text(140, "a tagline"),
  taglineSi: sinhala(200),
  announcement: optional(80),
  announcementSi: sinhala(120),
  teacher: z.object({
    name: text(60, "the teacher's name"),
    nameSi: sinhala(80),
    title: optional(200),
    titleSi: sinhala(300),
    subject: text(40, "the subject"),
    subjectSi: optional(40),
    photoKey: z.string().regex(/^site\/[\w-]+\.(jpg|png|webp)$/).nullable(),
  }),
  highlights: z.array(text(90, "the point")).max(MAX_HIGHLIGHTS),
  highlightsSi: z.array(optional(130)).max(MAX_HIGHLIGHTS).default([]),
  contact: z.object({
    phone: text(20, "a phone number").regex(/^[+\d][\d\s-]{8,}$/, "Enter a phone number like +94 77 123 4567"),
    // wa.me wants digits only, with the country code.
    whatsapp: optional(15).regex(/^(\d{9,15})?$/, "Digits only with the country code, like 94771234567"),
  }),
  bank: z.object({
    bank: text(40, "the bank"),
    branch: text(40, "the branch"),
    accountName: text(60, "the account name"),
    accountNumber: text(30, "the account number"),
  }),
  schedule: z
    .array(
      z.object({
        batch: text(50, "the batch"),
        batchSi: sinhala(80),
        day: text(30, "the day"),
        daySi: sinhala(40),
        time: text(40, "the time"),
        timeSi: sinhala(60),
        mode: optional(30),
        modeSi: sinhala(40),
      }),
    )
    .max(MAX_SCHEDULE_ROWS),
  notices: z.object({
    slipApproved: z.boolean(),
    slipRejected: z.boolean(),
    cashRecorded: z.boolean(),
    essayMarked: z.boolean(),
  }),
});

/** "teacher.name" → message, for showing errors next to fields. */
export function settingsErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of error.issues) out[i.path.join(".")] ??= i.message;
  return out;
}
