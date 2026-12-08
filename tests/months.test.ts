import { describe, expect, it } from "vitest";
import { addMonths, currentMonth, MAX_MONTHS_PER_PAYMENT, monthRange, monthSpan, monthsText, payableMonths } from "@/lib/months";

describe("months (Asia/Colombo)", () => {
  it("rolls over years", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
    expect(addMonths("2026-03", -15)).toBe("2024-12");
  });
  it("uses Colombo time, not UTC, for the current month", () => {
    // 2026-12-31 19:00 UTC is already 2027-01-01 00:30 in Colombo.
    expect(currentMonth(new Date("2026-12-31T19:00:00Z"))).toBe("2027-01");
    expect(currentMonth(new Date("2026-12-31T18:00:00Z"))).toBe("2026-12");
  });
  it("payable months are last, this and the next two", () => {
    expect(payableMonths(new Date("2026-12-15T06:00:00Z"))).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
  it("month range starts at Colombo midnight", () => {
    expect(monthRange("2026-12").start.toISOString()).toBe("2026-11-30T18:30:00.000Z");
  });
});

describe("multi-month payments (D-29)", () => {
  it("spans consecutive months across a year end", () => {
    expect(monthSpan("2026-11", 4)).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
    expect(monthSpan("2027-01", 1)).toEqual(["2027-01"]);
    expect(monthSpan("2027-01", MAX_MONTHS_PER_PAYMENT)).toHaveLength(MAX_MONTHS_PER_PAYMENT);
  });

  it("names a range in plain ASCII", () => {
    expect(monthsText(monthSpan("2026-12", 3))).toBe("Dec 2026 to Feb 2027");
    expect(monthsText(["2027-05"])).toBe("May 2027");
  });
});
