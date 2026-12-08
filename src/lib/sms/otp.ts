import "server-only";
import { splitSiteName } from "@/lib/site";
import { getDb } from "@/lib/db/mongo";
import { getSite } from "@/lib/settings/site";
import { sendSms } from "./index";
import {
  CODE_TTL_MS,
  codeMatches,
  codeText,
  generateCode,
  hashCode,
  MAX_ATTEMPTS,
  RESEND_AFTER_MS,
  VERIFIED_USE_MS,
} from "./otp-core";
import type { SmsPurpose } from "./types";

/**
 * One live code per number and purpose in `otp_codes` (D-25). The code itself
 * is never stored, only an HMAC of it.
 */
export class OtpError extends Error {}

type OtpDoc = {
  _id: string;
  hash: string;
  attempts: number;
  createdAt: Date;
  expiresAt: Date;
  verifiedAt: Date | null;
};

function secret(): string {
  return process.env.BETTER_AUTH_SECRET ?? "dev-only-secret-change-me-dev-only-secret-change-me";
}

const idFor = (purpose: SmsPurpose, phone: string) => `${purpose}:${phone}`;

let indexReady: Promise<unknown> | null = null;
function codes() {
  const c = getDb().collection<OtpDoc>("otp_codes");
  indexReady ??= c.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  return c;
}

/** Sends a new code. Throws OtpError when asked again too soon, or SmsLimitError over a cap. */
export async function issueCode(phone: string, purpose: SmsPurpose): Promise<void> {
  const c = codes();
  await indexReady;
  const now = new Date();
  const existing = await c.findOne({ _id: idFor(purpose, phone) });
  if (existing && now.getTime() - existing.createdAt.getTime() < RESEND_AFTER_MS) {
    const wait = Math.ceil((RESEND_AFTER_MS - (now.getTime() - existing.createdAt.getTime())) / 1000);
    throw new OtpError(`A code was just sent. You can ask for a new one in ${wait} s.`);
  }
  const code = generateCode();
  await c.replaceOne(
    { _id: idFor(purpose, phone) },
    { hash: hashCode(secret(), purpose, phone, code), attempts: 0, createdAt: now, expiresAt: new Date(now.getTime() + CODE_TTL_MS), verifiedAt: null },
    { upsert: true },
  );
  try {
    await sendSms({ to: phone, text: codeText(splitSiteName((await getSite()).name).short, purpose, code), purpose });
  } catch (error) {
    // Nothing was delivered: don't make the student wait to try again.
    await c.deleteOne({ _id: idFor(purpose, phone) });
    throw error;
  }
}

/** Checks a typed code. Wrong codes count; the fifth wrong one kills the code. */
export async function verifyCode(phone: string, purpose: SmsPurpose, code: string): Promise<void> {
  const c = codes();
  const now = new Date();
  const doc = await c.findOne({ _id: idFor(purpose, phone) });
  if (!doc || doc.expiresAt <= now) throw new OtpError("This code has expired. Ask for a new one.");
  if (doc.attempts >= MAX_ATTEMPTS) throw new OtpError("Too many wrong codes. Ask for a new one.");
  if (!codeMatches(secret(), purpose, phone, code.trim(), doc.hash)) {
    const after = await c.findOneAndUpdate({ _id: doc._id }, { $inc: { attempts: 1 } }, { returnDocument: "after" });
    const left = MAX_ATTEMPTS - (after?.attempts ?? MAX_ATTEMPTS);
    throw new OtpError(left > 0 ? `That code is not right. ${left} ${left === 1 ? "try" : "tries"} left.` : "Too many wrong codes. Ask for a new one.");
  }
  await c.updateOne(
    { _id: doc._id },
    { $set: { verifiedAt: now, expiresAt: new Date(now.getTime() + VERIFIED_USE_MS) } },
  );
}

/** Uses up a verified code (once). True if there was one, verified recently. */
export async function consumeVerified(phone: string, purpose: SmsPurpose): Promise<boolean> {
  const now = new Date();
  const doc = await codes().findOneAndDelete({
    _id: idFor(purpose, phone),
    verifiedAt: { $gte: new Date(now.getTime() - VERIFIED_USE_MS) },
    expiresAt: { $gt: now },
  });
  return Boolean(doc);
}
