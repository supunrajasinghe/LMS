import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db/mongo";
import type { SmsProvider } from "./types";

/**
 * Development provider (D-24): prints the message to the server log and keeps
 * the last one per number on globalThis, so every route bundle sees it.
 * With SMS_TEST_OUTBOX=1 it also writes each message to the `sms_outbox`
 * collection, where the end-to-end tests read codes (D-36).
 */
type Outbox = Map<string, { text: string; at: Date }>;
const g = globalThis as unknown as { __lmsSmsOutbox?: Outbox };
const outbox: Outbox = (g.__lmsSmsOutbox ??= new Map());

export const consoleSmsProvider: SmsProvider = {
  name: "console",
  async send({ to, text }) {
    outbox.set(to, { text, at: new Date() });
    console.info(`[sms:console] ${to} ← ${text}`);
    if (process.env.SMS_TEST_OUTBOX === "1") await getDb().collection("sms_outbox").insertOne({ to, text, at: new Date() });
    return { providerMessageId: `console-${randomUUID()}` };
  },
};

/** Last 6-digit code the console provider "sent" to a number (dev and tests only). */
export function lastConsoleCode(phone: string): string | null {
  const m = outbox.get(phone);
  return m ? (/\b(\d{6})\b/.exec(m.text)?.[1] ?? null) : null;
}
