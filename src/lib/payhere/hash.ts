/**
 * PayHere checkout hash and notify signature (PayHere Checkout API; same
 * code as RouteMate/GannaGo). Pure functions — the caller passes the secret.
 *
 *   hash   = UPPER(md5(merchant_id + order_id + amount + currency + UPPER(md5(secret))))
 *   md5sig = UPPER(md5(merchant_id + order_id + payhere_amount + payhere_currency
 *                      + status_code + UPPER(md5(secret))))
 */
import { createHash, timingSafeEqual } from "node:crypto";

const md5Upper = (s: string) => createHash("md5").update(s, "utf8").digest("hex").toUpperCase();

/** 2 decimals, dot, no thousands separator (1500 → "1500.00"). Hashed and posted as is. */
export function formatAmount(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) throw new Error(`Invalid amount: ${amount}`);
  const cents = Math.round(amount * 100);
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

export function checkoutHash(i: { merchantId: string; orderId: string; amount: number; currency: string; merchantSecret: string }) {
  return md5Upper(i.merchantId + i.orderId + formatAmount(i.amount) + i.currency + md5Upper(i.merchantSecret));
}

export type NotifySignedFields = {
  merchant_id: string;
  order_id: string;
  payhere_amount: string;
  payhere_currency: string;
  status_code: string;
  md5sig: string;
};

export function notifySignature(f: Omit<NotifySignedFields, "md5sig">, merchantSecret: string): string {
  return md5Upper(f.merchant_id + f.order_id + f.payhere_amount + f.payhere_currency + f.status_code + md5Upper(merchantSecret));
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** True only for OUR merchant with a matching md5sig. */
export function verifyNotifySig(f: NotifySignedFields, merchantId: string, merchantSecret: string): boolean {
  if (!f.md5sig || !safeEqual(f.merchant_id ?? "", merchantId)) return false;
  return safeEqual(notifySignature(f, merchantSecret), f.md5sig);
}
