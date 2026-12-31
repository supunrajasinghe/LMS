import { describe, expect, it } from "vitest";
import { siteSchema } from "@/lib/settings/schema";
import { localizeSite, mergeSite, siteDefaults, type ScheduleRow } from "@/lib/site";

describe("Sinhala home page text (D-51)", () => {
  it("shows Sinhala where the owner wrote it, English elsewhere", () => {
    const site = {
      ...siteDefaults,
      tagline: "English tagline",
      taglineSi: "",
      highlights: ["One", "Two"],
      highlightsSi: ["එක", ""],
      schedule: [{ ...siteDefaults.schedule[0], day: "Saturday", daySi: "සෙනසුරාදා", mode: "Hall", modeSi: "" }],
    };
    const si = localizeSite(site, "si");
    expect(si.tagline).toBe("English tagline");
    expect(si.highlights).toEqual(["එක", "Two"]);
    expect(si.schedule[0]).toMatchObject({ day: "සෙනසුරාදා", mode: "Hall" });
    expect(si.teacher.subject).toBe(siteDefaults.teacher.subjectSi);
    expect(localizeSite(site, "en")).toBe(site);
  });

  it("an emptied English badge hides the Sinhala one too", () => {
    expect(localizeSite({ ...siteDefaults, announcement: "" }, "si").announcement).toBe("");
  });

  it("settings saved before the Sinhala boxes don't pick up the default Sinhala", () => {
    const oldRow = { batch: "2027 Theory", day: "Friday", time: "4 pm", mode: "" } as ScheduleRow;
    const site = mergeSite({ tagline: "My own", highlights: ["Mine"], schedule: [oldRow] });
    expect(site).toMatchObject({ taglineSi: "", announcementSi: "", highlightsSi: [""] });
    expect(site.schedule[0]).toMatchObject({ batch: "2027 Theory", batchSi: "", daySi: "", timeSi: "", modeSi: "" });
    expect(localizeSite(site, "si").tagline).toBe("My own");
    expect(siteSchema.safeParse(site).success).toBe(true);
  });

  it("the defaults are valid, with Sinhala for every point", () => {
    expect(siteSchema.safeParse(siteDefaults).success).toBe(true);
    expect(siteDefaults.highlightsSi).toHaveLength(siteDefaults.highlights.length);
  });
});
