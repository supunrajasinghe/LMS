import "server-only";
import { getDb } from "@/lib/db/mongo";
import { colomboDate } from "@/lib/months";
import { isSriLankaMobileE164 } from "@/lib/auth/fields";
import { consoleSmsProvider } from "./console";
import { createFitSmsProvider } from "./fitsms";
import { maskPhone, SmsLimitError, type SmsProvider, type SmsPurpose } from "./types";

export { SmsLimitError } from "./types";

/** Sending is cheap but not free: caps stop SMS pumping (D-24). */
export const PER_PHONE_PER_HOUR = 5;
const DEFAULT_DAILY_CAP = 300;
const LOG_TTL_DAYS = 90;

export function smsProvider(env: NodeJS.ProcessEnv = process.env): SmsProvider {
  const name = (env.SMS_PROVIDER ?? "console").toLowerCase();
  if (name === "fitsms") return createFitSmsProvider(env);
  if (name === "console") {
    if (env.NODE_ENV === "production" && env.NEXT_PHASE !== "phase-production-build") {
      throw new Error("SMS_PROVIDER=console is not allowed in production");
    }
    return consoleSmsProvider;
  }
  throw new Error(`Unknown SMS_PROVIDER "${name}"`);
}

function dailyCap(): number {
  const cap = Number(process.env.SMS_DAILY_CAP);
  return Number.isFinite(cap) && cap > 0 ? cap : DEFAULT_DAILY_CAP;
}

let indexes: Promise<unknown> | null = null;
function ensureIndexes() {
  const db = getDb();
  indexes ??= Promise.all([
    db.collection("sms_counters").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("sms_log").createIndex({ createdAt: 1 }, { expireAfterSeconds: LOG_TTL_DAYS * 86400 }),
  ]);
  return indexes;
}

/** SMS still allowed today under SMS_DAILY_CAP (Asia/Colombo day). */
export async function dailyRemaining(now = new Date()): Promise<number> {
  const doc = await getDb()
    .collection<{ _id: string; count: number }>("sms_counters")
    .findOne({ _id: `day:${colomboDate(now)}` });
  return Math.max(0, dailyCap() - (doc?.count ?? 0));
}

/**
 * Counts this send; throws SmsLimitError over a cap. The per-number cap is for
 * codes only (anyone can ask for a code); notices are sent by the teacher and
 * only count towards the daily cap.
 */
async function reserve(phone: string, now: Date, purpose: SmsPurpose) {
  await ensureIndexes();
  const counters = getDb().collection<{ _id: string; count: number; expiresAt: Date }>("sms_counters");
  const bump = async (id: string, ttlMs: number) =>
    (
      await counters.findOneAndUpdate(
        { _id: id },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now.getTime() + ttlMs) } },
        { upsert: true, returnDocument: "after" },
      )
    )?.count ?? 1;
  if (purpose !== "notice" && (await bump(`phone:${phone}:${now.toISOString().slice(0, 13)}`, 2 * 3600_000)) > PER_PHONE_PER_HOUR) {
    throw new SmsLimitError("phone");
  }
  if ((await bump(`day:${colomboDate(now)}`, 2 * 86400_000)) > dailyCap()) throw new SmsLimitError("daily");
}

/**
 * Sends one SMS and logs the attempt without its text (the text holds a code).
 * Throws SmsLimitError over a cap, or the provider's error.
 */
export async function sendSms(input: { to: string; text: string; purpose: SmsPurpose }): Promise<void> {
  if (!isSriLankaMobileE164(input.to)) throw new Error("Refusing to send SMS to a non Sri Lankan mobile");
  const now = new Date();
  const provider = smsProvider();
  const log = getDb().collection("sms_log");
  const base = { to: maskPhone(input.to), purpose: input.purpose, provider: provider.name, createdAt: now };
  try {
    await reserve(input.to, now, input.purpose);
  } catch (error) {
    if (error instanceof SmsLimitError) await log.insertOne({ ...base, ok: false, error: `limit:${error.scope}` });
    throw error;
  }
  try {
    const r = await provider.send({ to: input.to, text: input.text });
    await log.insertOne({ ...base, ok: true, providerMessageId: r.providerMessageId, segments: r.segments ?? null });
  } catch (error) {
    await log.insertOne({ ...base, ok: false, error: error instanceof Error ? error.message.slice(0, 300) : "unknown" });
    console.error("[sms] send failed", maskPhone(input.to), error);
    throw error;
  }
}
