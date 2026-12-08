import "server-only";
import { appUrl as baseUrl } from "@/lib/app-url";

/**
 * PayHere is off until both merchant values are set (D-19). PAYHERE_MODE
 * picks the host: "live" → www.payhere.lk, anything else → sandbox.
 */
export type PayhereConfig = { merchantId: string; merchantSecret: string; live: boolean; checkoutUrl: string; appUrl: string };

export function payhereConfig(): PayhereConfig | null {
  const merchantId = process.env.PAYHERE_MERCHANT_ID?.trim();
  const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET?.trim();
  if (!merchantId || !merchantSecret) return null;
  const live = process.env.PAYHERE_MODE === "live";
  const appUrl = baseUrl();
  return {
    merchantId,
    merchantSecret,
    live,
    checkoutUrl: live ? "https://www.payhere.lk/pay/checkout" : "https://sandbox.payhere.lk/pay/checkout",
    appUrl,
  };
}

export const payhereEnabled = () => payhereConfig() !== null;
