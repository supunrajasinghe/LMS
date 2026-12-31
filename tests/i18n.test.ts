import { describe, expect, it } from "vitest";
import { DICTS, toLang, translateMessage } from "@/lib/i18n";
import { en } from "@/lib/i18n/en";
import { si } from "@/lib/i18n/si";
import { adminText, dateLabel, presetInEnglish, type AdminText } from "@/lib/i18n/admin";
import { adminMessagesSi } from "@/lib/i18n/admin-messages-si";
import { adminSi } from "@/lib/i18n/admin-si";
import { siteEn } from "@/lib/i18n/site-en";
import { siteSi } from "@/lib/i18n/site-si";
import { payhereStatusText } from "@/lib/payhere/status";
import { dayMonth, monthLabel, monthsText } from "@/lib/months";

/** Every leaf path in a dictionary, with its kind (string, function, array length). Sinhala may ignore an argument English needs (plurals). */
function shape(obj: unknown, path = ""): string[] {
  if (typeof obj === "string") return [`${path}:string`];
  if (typeof obj === "function") return [`${path}:fn`];
  if (Array.isArray(obj)) return [`${path}:array${obj.length}`];
  if (obj instanceof RegExp) return [`${path}:regexp`];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => shape(v, path ? `${path}.${k}` : k));
}

describe("dictionaries", () => {
  it("si has exactly the keys of en (messages aside)", () => {
    const strip = (d: typeof en) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== "messages"));
    expect(shape(strip(si))).toEqual(shape(strip(en)));
  });

  it("the public pages have the same keys, and as many steps and points, in both", () => {
    expect(shape(siteSi)).toEqual(shape(siteEn));
    expect(siteSi.app.steps("PoliLab")).toHaveLength(siteEn.app.steps("PoliLab").length);
  });

  it("has a Sinhala status label for every status English has", () => {
    expect(Object.keys(si.status).sort()).toEqual(Object.keys(en.status).sort());
    expect(Object.keys(si.history.methods).sort()).toEqual(Object.keys(en.history.methods).sort());
    expect(Object.keys(si.month.types).sort()).toEqual(Object.keys(en.month.types).sort());
  });

  it("reads the cookie value safely", () => {
    expect(toLang("si")).toBe("si");
    expect(toLang("en")).toBe("en");
    expect(toLang("fr")).toBe("en");
    expect(toLang(undefined)).toBe("en");
  });
});

describe("translateMessage", () => {
  it("translates a known server message to Sinhala", () => {
    expect(translateMessage(DICTS.si, "Choose a batch")).toBe("කණ්ඩායමක් තෝරන්න");
  });

  it("fills numbers from message patterns", () => {
    expect(translateMessage(DICTS.si, "That code is not right. 2 tries left.")).toContain("2");
    expect(translateMessage(DICTS.si, "That code is not right. 1 try left.")).toMatch(/^කේතය වැරදියි/);
    expect(translateMessage(DICTS.si, "Slip sent for 3 months. They unlock as soon as the teacher approves it.")).toMatch(/^මාස 3/);
  });

  it("names the months of a message in Sinhala", () => {
    expect(translateMessage(DICTS.si, "You already have an active card for December 2026, January 2027.")).toContain("2026 දෙසැම්බර්, 2027 ජනවාරි");
    expect(translateMessage(DICTS.si, "A slip for May 2027 is already waiting for approval.")).toMatch(/^2027 මැයි/);
    expect(translateMessage(DICTS.si, "File is too large (max 10 MB).")).toContain("10");
  });

  it("leaves unknown messages and English as they are", () => {
    expect(translateMessage(DICTS.si, "Something new went wrong.")).toBe("Something new went wrong.");
    expect(translateMessage(DICTS.en, "Choose a batch")).toBe("Choose a batch");
    expect(translateMessage(DICTS.si, undefined)).toBeUndefined();
  });

  it("covers the student-facing messages that do not carry numbers", () => {
    const fixed = [
      "That login and password don't match.",
      "Enter a valid Sri Lankan mobile (07X XXX XXXX)",
      "This mobile number already has an account. Log in instead.",
      "Upload a photo of the slip",
      "Send either photos or one PDF, not both.",
      "This file type is not allowed.",
      "Online payment cancelled.",
      "Paid in cash at the class instead.",
      "Too many codes sent to this number. Try again in an hour.",
      "SMS is paused for today. Try again tomorrow or ask the teacher.",
      ...[2, 0, -1, -2, -3, null].filter((c) => c !== 2).map(payhereStatusText),
    ];
    for (const m of fixed) expect(translateMessage(DICTS.si, m)).not.toBe(m);
  });
});

describe("Sinhala months", () => {
  it("names months from a fixed table, not the runtime's locale data", () => {
    expect(monthLabel("2026-12", "long", "si")).toBe("2026 දෙසැම්බර්");
    expect(monthLabel("2027-01", "short", "si")).toBe("2027 ජන");
    expect(monthLabel("2026-12")).toBe("December 2026");
  });

  it("writes a month range in Sinhala and keeps English plain for SMS", () => {
    expect(monthsText(["2027-01", "2027-03", "2027-02"], "si")).toBe("2027 ජන සිට 2027 මාර්තු දක්වා");
    expect(monthsText(["2027-01", "2027-02"])).toBe("Jan 2027 to Feb 2027");
  });

  it("gives the Colombo day and month", () => {
    // 2026-12-07 20:00 UTC is already 8 Dec in Colombo (UTC+5:30).
    expect(dayMonth(new Date("2026-12-07T20:00:00Z"), "si")).toBe("දෙසැ 8");
  });
});

describe("teacher area (D-53)", () => {
  const tr = adminText("si");
  const say = (m: string) => translateMessage({ ...DICTS.si, messages: adminMessagesSi }, m);
  const parts = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

  it("fills in the same parts in both languages", () => {
    for (const [text, sinhala] of Object.entries(adminSi)) expect(parts(sinhala), text).toEqual(parts(text));
    expect(tr("Edit {title}", { title: "Unit 1" })).toBe("Unit 1 සංස්කරණය කරන්න");
    expect(adminText("en")("Edit {title}", { title: "{x}" })).toBe("Edit {x}");
  });

  it("dates a day with its year", () => {
    const day = new Date("2026-12-07T20:00:00Z");
    expect(dateLabel(day, "en")).toMatch(/Dec.*2026/);
    expect(dateLabel(day, "si")).toBe("2026 දෙසැ 8");
    expect(dateLabel(new Date("2026-12-31T20:00:00Z"), "si")).toBe("2027 ජන 1");
  });

  it("saves a ready-made reason in English and typed text as typed", () => {
    const presets: AdminText[] = ["Slip is not readable"];
    expect(presetInEnglish(tr, presets, tr("Slip is not readable"))).toBe("Slip is not readable");
    expect(presetInEnglish(tr, presets, "වෙනත් හේතුවක්")).toBe("වෙනත් හේතුවක්");
    expect(translateMessage(DICTS.si, "Slip is not readable")).toBe(tr("Slip is not readable"));
  });

  it("translates the messages of every teacher form", () => {
    const messages = [
      'Batch "2027 Theory" created.', "Marked 3 months as paid in cash. The cards are active.", "This student's card for December 2026 is already active.",
      '"Unit 1" added to free materials.', "Question 3 needs at least two options", "Question 2: marks must be between 0 and 1.5.",
      "2 student(s) already sat this exam, so its questions and answers can't change. You can still edit the title, instructions and publishing.",
      "Posted to 1 student.", "Posted to 12 students. Sending 11 SMS…", "Keep the point under 90 characters", "Enter the teacher's name", "Too big: expected number to be <=1000000",
    ];
    for (const m of messages) expect(say(m), m).toMatch(/[\u0D80-\u0DFF]/);
    expect(say("Question 3 needs at least two options")).toBe("ප්‍රශ්නය 3: අවම වශයෙන් වරණ දෙකක් අවශ්‍යයි");
    expect(say("Enter the bank")).toBe("බැංකුව ඇතුළත් කරන්න");
  });
});
