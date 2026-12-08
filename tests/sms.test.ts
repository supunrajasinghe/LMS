import { describe, expect, it } from "vitest";
import { smsEncoding } from "@/lib/sms/encoding";
import { codeMatches, codeText, generateCode, hashCode } from "@/lib/sms/otp-core";
import { maskPhone } from "@/lib/sms/types";
import { createFitSmsProvider } from "@/lib/sms/fitsms";

describe("codes", () => {
  it("are six digits", () => {
    for (let i = 0; i < 200; i++) expect(generateCode()).toMatch(/^\d{6}$/);
  });

  it("match only for the same secret, purpose, number and code", () => {
    const h = hashCode("s", "signup", "+94771234567", "012345");
    expect(codeMatches("s", "signup", "+94771234567", "012345", h)).toBe(true);
    expect(codeMatches("s", "reset", "+94771234567", "012345", h)).toBe(false);
    expect(codeMatches("s", "signup", "+94771234568", "012345", h)).toBe(false);
    expect(codeMatches("s", "signup", "+94771234567", "012346", h)).toBe(false);
    expect(codeMatches("x", "signup", "+94771234567", "012345", h)).toBe(false);
    expect(codeMatches("s", "signup", "+94771234567", "12345", h)).toBe(false);
  });

  it("texts fit one plain SMS", () => {
    for (const p of ["signup", "reset"] as const) {
      const shape = smsEncoding(codeText("Vidya Academy", p, "123456"));
      expect(shape).toMatchObject({ encoding: "plain", segments: 1 });
      expect(codeText("Vidya Academy", p, "123456").length).toBeLessThanOrEqual(70);
    }
  });
});

describe("smsEncoding", () => {
  it("counts GSM-7 and Unicode segments", () => {
    expect(smsEncoding("a".repeat(160))).toMatchObject({ encoding: "plain", segments: 1 });
    expect(smsEncoding("a".repeat(161))).toMatchObject({ encoding: "plain", segments: 2 });
    expect(smsEncoding("ආයුබෝවන්")).toMatchObject({ encoding: "unicode", segments: 1 });
    expect(smsEncoding("€".repeat(80))).toMatchObject({ encoding: "plain", segments: 1 });
  });
});

describe("maskPhone", () => {
  it("hides the middle digits", () => {
    expect(maskPhone("+94771234567")).toBe("+9477•••4567");
  });
});

describe("FitSMS provider", () => {
  const env = { FITSMS_API_TOKEN: "t", SMS_SENDER_ID: "VidyaAcad" } as unknown as NodeJS.ProcessEnv;

  it("posts the v4 shape and returns the ruid", async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    const fake = (async (url: string, init: RequestInit) => {
      seen = { url, init };
      return new Response(JSON.stringify({ status: "success", data: { ruid: "R1" } }), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await createFitSmsProvider(env, fake).send({ to: "+94771234567", text: "hi" });
    expect(r).toEqual({ providerMessageId: "R1", segments: 1 });
    expect(seen!.url).toBe("https://app.fitsms.lk/api/v4/sms/send");
    expect(JSON.parse(String(seen!.init.body))).toEqual({ recipient: "94771234567", sender_id: "VidyaAcad", type: "plain", message: "hi" });
    expect((seen!.init.headers as Record<string, string>).Authorization).toBe("Bearer t");
  });

  it("throws on an error reply", async () => {
    const fake = (async () => new Response(JSON.stringify({ status: "error", message: "Insufficient balance" }), { status: 200 })) as unknown as typeof fetch;
    await expect(createFitSmsProvider(env, fake).send({ to: "+94771234567", text: "hi" })).rejects.toThrow(/Insufficient balance/);
  });

  it("refuses to start without settings", () => {
    expect(() => createFitSmsProvider({} as NodeJS.ProcessEnv)).toThrow(/FITSMS_API_TOKEN/);
  });
});
