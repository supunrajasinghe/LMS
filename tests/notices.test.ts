import { describe, expect, it } from "vitest";
import { smsEncoding } from "@/lib/sms/encoding";
import { monthsText, noticeText } from "@/lib/sms/notice-text";

const site = "Vidya Academy";
const batch = "2027 A/L Political Science Theory";

describe("notice SMS", () => {
  it("names one month or a range", () => {
    expect(monthsText(["2027-01"])).toBe("January 2027");
    expect(monthsText(["2027-03", "2027-01", "2027-02"])).toBe("Jan 2027 to Mar 2027");
  });

  it("fits common notices in one plain segment", () => {
    for (const text of [
      noticeText.slipApproved(site, batch, ["2027-01"]),
      noticeText.cashRecorded(site, batch, ["2027-01", "2027-02", "2027-03"], 9000),
      noticeText.essayMarked(site, "Unit 4 structured paper", 34, 50),
    ]) {
      const shape = smsEncoding(text);
      expect(shape.encoding, text).toBe("plain");
      expect(shape.segments, text).toBe(1);
    }
  });

  it("shortens long titles and reasons", () => {
    const text = noticeText.slipRejected(site, "x".repeat(200), ["2027-01"], "y".repeat(300));
    expect(text.length).toBeLessThan(260);
    expect(text).toContain("...");
    expect(smsEncoding(text).encoding).toBe("plain");
  });
});

describe("splitSiteName", () => {
  it("splits a name at its dash: short for SMS and the logo, rest under it", async () => {
    const { splitSiteName } = await import("@/lib/site");
    expect(splitSiteName("PoliLab - Academy of Political Science")).toEqual({ short: "PoliLab", rest: "Academy of Political Science" });
    expect(splitSiteName("PoliLab – Academy")).toEqual({ short: "PoliLab", rest: "Academy" });
    expect(splitSiteName("Vidya Academy")).toEqual({ short: "Vidya Academy", rest: "" });
  });
});
