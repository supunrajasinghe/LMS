import { smsEncoding } from "./encoding";
import type { SmsProvider } from "./types";

/**
 * FitSMS.lk v4 (SMS_PROVIDER=fitsms, D-24): POST /sms/send with a Bearer token.
 * Same request shape as GannaGo's adapter; the live reply shape is to be
 * confirmed with the owner's first real send (docs/sms.md).
 */
export const FITSMS_API = "https://app.fitsms.lk/api/v4";
const TIMEOUT_MS = 10_000;

type Envelope = { status?: string; message?: string; data?: { ruid?: string } };

export function createFitSmsProvider(env: NodeJS.ProcessEnv = process.env, fetchImpl: typeof fetch = fetch): SmsProvider {
  const token = env.FITSMS_API_TOKEN;
  const senderId = env.SMS_SENDER_ID;
  if (!token) throw new Error("FitSMS needs FITSMS_API_TOKEN");
  if (!senderId) throw new Error("FitSMS needs SMS_SENDER_ID");
  return {
    name: "fitsms",
    async send({ to, text }) {
      const shape = smsEncoding(text);
      const res = await fetchImpl(`${FITSMS_API}/sms/send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ recipient: to.replace(/^\+/, ""), sender_id: senderId, type: shape.encoding, message: text }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const body = (await res.json().catch(() => null)) as Envelope | null;
      if (!res.ok || body?.status !== "success") {
        throw new Error(`FitSMS send failed (HTTP ${res.status}): ${body?.message ?? "no message"}`);
      }
      const ruid = body.data?.ruid;
      if (!ruid) throw new Error("FitSMS send returned no ruid");
      return { providerMessageId: ruid, segments: shape.segments };
    },
  };
}
