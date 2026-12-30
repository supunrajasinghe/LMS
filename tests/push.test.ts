import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/mongo", () => ({ getDb: () => { throw new Error("no database here"); } }));

import { expoProvider, pushProvider } from "@/lib/push/provider";
import { pushText } from "@/lib/push/text";

const message = { to: "ExponentPushToken[abcdefgh]", title: "T", body: "B", path: "/exams" };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const nowait = async () => {};
afterEach(() => vi.unstubAllGlobals());

describe("Expo push", () => {
  it("sends the screen to open, and tells a removed app from other errors", async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => reply(200, { data: [{ status: "ok", id: "r1" }, { status: "error", details: { error: "DeviceNotRegistered" } }, { status: "error", details: { error: "MessageTooBig" } }] }));
    vi.stubGlobal("fetch", fetch);
    const tickets = await expoProvider("key", nowait).send([message, message, message]);
    expect(tickets).toEqual([{ ok: true, id: "r1" }, { ok: false, gone: true, error: "DeviceNotRegistered" }, { ok: false, gone: false, error: "MessageTooBig" }]);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://exp.host/--/api/v2/push/send");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer key");
    expect(JSON.parse(String(init.body))[0]).toMatchObject({ to: message.to, data: { path: "/exams" }, channelId: "default" });
  });

  it("tries again when Expo is busy, not when it refuses", async () => {
    const busy = vi.fn().mockResolvedValueOnce(reply(503, {})).mockResolvedValueOnce(reply(429, {})).mockResolvedValue(reply(200, { data: [{ status: "ok", id: "r" }] }));
    vi.stubGlobal("fetch", busy);
    expect(await expoProvider(undefined, nowait).send([message])).toEqual([{ ok: true, id: "r" }]);
    expect(busy).toHaveBeenCalledTimes(3);
    const refused = vi.fn(async () => reply(400, { errors: [] }));
    vi.stubGlobal("fetch", refused);
    await expect(expoProvider(undefined, nowait).send([message])).rejects.toThrow("400");
    expect(refused).toHaveBeenCalledTimes(1);
  });

  it("reads receipts and leaves out unknown ones", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply(200, { data: { a: { status: "ok" }, b: { status: "error", details: { error: "DeviceNotRegistered" } } } })));
    const receipts = await expoProvider(undefined, nowait).receipts(["a", "b", "c"]);
    expect([...receipts]).toEqual([["a", { ok: true, id: "a" }], ["b", { ok: false, gone: true, error: "DeviceNotRegistered" }]]);
  });

  it("uses Expo in production and the log elsewhere", () => {
    expect(pushProvider({ NODE_ENV: "production" } as NodeJS.ProcessEnv).name).toBe("expo");
    expect(pushProvider({ NODE_ENV: "development" } as NodeJS.ProcessEnv).name).toBe("console");
  });
});

describe("notification text", () => {
  it("speaks the phone's language and stays short", () => {
    const approved = pushText.approved("2027 A/L", ["2027-01"]);
    expect(approved("en").body).toBe("2027 A/L, January 2027: payment received.");
    expect(approved("si").title).toMatch(/[\u0D80-\u0DFF]/);
    const long = pushText.announcement("t".repeat(200), "line\n\n".repeat(200))("en");
    expect(long.title.length).toBeLessThanOrEqual(80);
    expect(long.body.length).toBeLessThanOrEqual(160);
    expect(long.body).not.toContain("\n");
  });

  it("never puts marks on the lock screen", () => {
    expect(JSON.stringify(pushText.marked("e1", "Paper II")("en"))).not.toMatch(/\d+\/\d+|%/);
  });
});
