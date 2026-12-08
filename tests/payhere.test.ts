import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { checkoutHash, formatAmount, notifySignature, verifyNotifySig } from "@/lib/payhere/hash";

const md5 = (s: string) => createHash("md5").update(s).digest("hex").toUpperCase();
const secret = "test-secret";
const fields = { merchant_id: "1211149", order_id: "LMS-ABC", payhere_amount: "1500.00", payhere_currency: "LKR", status_code: "2" };

describe("formatAmount", () => {
  it("always has two decimals and no separators", () => {
    expect(formatAmount(1500)).toBe("1500.00");
    expect(formatAmount(12345.5)).toBe("12345.50");
    expect(formatAmount(0.1 + 0.2)).toBe("0.30");
    expect(() => formatAmount(-1)).toThrow();
    expect(() => formatAmount(Number.NaN)).toThrow();
  });
});

describe("checkoutHash", () => {
  it("matches PayHere's formula", () => {
    const want = md5("1211149" + "LMS-ABC" + "1500.00" + "LKR" + md5(secret));
    expect(checkoutHash({ merchantId: "1211149", orderId: "LMS-ABC", amount: 1500, currency: "LKR", merchantSecret: secret })).toBe(want);
  });
});

describe("verifyNotifySig", () => {
  const md5sig = notifySignature(fields, secret);

  it("accepts a correctly signed notify", () => {
    expect(md5sig).toBe(md5("1211149LMS-ABC1500.00LKR2" + md5(secret)));
    expect(verifyNotifySig({ ...fields, md5sig }, "1211149", secret)).toBe(true);
  });

  it("rejects tampering, another merchant, a wrong secret or a lower-case sig", () => {
    expect(verifyNotifySig({ ...fields, payhere_amount: "15.00", md5sig }, "1211149", secret)).toBe(false);
    expect(verifyNotifySig({ ...fields, status_code: "2", order_id: "LMS-OTHER", md5sig }, "1211149", secret)).toBe(false);
    expect(verifyNotifySig({ ...fields, md5sig }, "9999999", secret)).toBe(false);
    expect(verifyNotifySig({ ...fields, md5sig }, "1211149", "other")).toBe(false);
    expect(verifyNotifySig({ ...fields, md5sig: md5sig.toLowerCase() }, "1211149", secret)).toBe(false);
    expect(verifyNotifySig({ ...fields, md5sig: "" }, "1211149", secret)).toBe(false);
  });
});
