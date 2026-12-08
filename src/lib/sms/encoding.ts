/**
 * How a text will travel as SMS (plan 0001 D-24):
 * GSM-7 ("plain", 160 chars, 153 per part) or UCS-2 ("unicode", 70, 67 per part).
 * One character outside GSM-7 (a curly quote, an emoji, any Sinhala/Tamil letter)
 * makes the whole message unicode, which costs 2–3× as much.
 */
export type SmsEncoding = "plain" | "unicode";

const GSM7_BASIC = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?" +
    "¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà"
);
/** Extension table: each costs two characters. */
const GSM7_EXTENDED = new Set("^{}\\[~]|€\f");

export interface SmsShape {
  encoding: SmsEncoding;
  /** Length in the encoding's units (GSM-7 septets, or UTF-16 code units). */
  length: number;
  segments: number;
}

export function smsEncoding(text: string): SmsShape {
  let septets = 0;
  for (const ch of text) {
    if (GSM7_BASIC.has(ch)) septets += 1;
    else if (GSM7_EXTENDED.has(ch)) septets += 2;
    else {
      const length = text.length;
      return { encoding: "unicode", length, segments: length <= 70 ? 1 : Math.ceil(length / 67) };
    }
  }
  return { encoding: "plain", length: septets, segments: septets <= 160 ? 1 : Math.ceil(septets / 153) };
}
