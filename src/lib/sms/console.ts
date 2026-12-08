import { randomUUID } from "node:crypto";
import type { SmsProvider } from "./types";

/**
 * Development provider (D-24): prints the message to the server log and keeps
 * the last one per number on globalThis, so every route bundle sees it.
 */
type Outbox = Map<string, { text: string; at: Date }>;
const g = globalThis as unknown as { __lmsSmsOutbox?: Outbox };
const outbox: Outbox = (g.__lmsSmsOutbox ??= new Map());

export const consoleSmsProvider: SmsProvider = {
  name: "console",
  async send({ to, text }) {
    outbox.set(to, { text, at: new Date() });
    console.info(`[sms:console] ${to} ← ${text}`);
    return { providerMessageId: `console-${randomUUID()}` };
  },
};

/** Last 6-digit code the console provider "sent" to a number (dev and tests only). */
export function lastConsoleCode(phone: string): string | null {
  const m = outbox.get(phone);
  return m ? (/\b(\d{6})\b/.exec(m.text)?.[1] ?? null) : null;
}
