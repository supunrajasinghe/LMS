export type SmsPurpose = "signup" | "reset" | "notice";

export type SmsMessage = { to: string; text: string };

export type SmsSendResult = { providerMessageId: string; segments?: number };

export interface SmsProvider {
  readonly name: "console" | "fitsms";
  send(message: SmsMessage): Promise<SmsSendResult>;
}

/** A cap was hit (D-24): too many for this number this hour, or for the whole day. */
export class SmsLimitError extends Error {
  constructor(public readonly scope: "phone" | "daily") {
    super(scope === "phone" ? "Too many codes sent to this number. Try again in an hour." : "SMS is paused for today. Try again tomorrow or ask the teacher.");
  }
}

/** "+94771234567" → "+9477•••4567" for logs. */
export function maskPhone(e164: string): string {
  return e164.length > 8 ? `${e164.slice(0, 5)}•••${e164.slice(-4)}` : "•••";
}
