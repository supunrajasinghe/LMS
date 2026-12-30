import { describe, expect, it } from "vitest";
import { MAX_WRITTEN_LENGTH, cleanSheetAnswer, gradeSheet, missingKey, resultsReleased, sameLayout, sheetDeadline, sheetGroups, sheetPhase, type SheetQuestion } from "@/lib/exams/sheet";
import { dateTimeLabel, fromDateTimeInput, toDateTimeInput } from "@/lib/months";

const single: SheetQuestion = { kind: "SINGLE", optionCount: 5, marks: 1, correct: [2], modelAnswer: "" };
const multi: SheetQuestion = { kind: "MULTI", optionCount: 5, marks: 2, correct: [0, 3], modelAnswer: "" };
const written: SheetQuestion = { kind: "WRITTEN", optionCount: 0, marks: 2.5, correct: [], modelAnswer: "" };
const sheet = [single, multi, written];
const pick = (questionIndex: number, ...selected: number[]) => ({ questionIndex, selected, text: "" });
const text = (questionIndex: number, t: string) => ({ questionIndex, selected: [], text: t });

describe("gradeSheet", () => {
  it("adds up choice marks and the teacher's marks", () => {
    const r = gradeSheet(sheet, [pick(0, 2), pick(1, 3, 0), text(2, "Democracy")], [{ questionIndex: 2, marks: 1.5 }]);
    expect(r).toMatchObject({ score: 4.5, totalMarks: 5.5, complete: true, needsMarking: false });
  });
  it("gives no part marks for several answers", () => {
    for (const s of [[0], [0, 3, 4], [1, 2]]) expect(gradeSheet([multi], [pick(0, ...s)], []).score).toBe(0);
  });
  it("waits for the teacher when a written answer has no marks", () => {
    const r = gradeSheet(sheet, [pick(0, 2), text(2, "Democracy")], []);
    expect(r).toMatchObject({ score: 1, complete: false, needsMarking: true });
    expect(r.lines.map((l) => l.state)).toEqual(["RIGHT", "BLANK", "TO_MARK"]);
  });
  it("scores a blank written answer 0 without asking the teacher", () => {
    expect(gradeSheet([written], [text(0, "  \n ")], [])).toMatchObject({ score: 0, complete: true, needsMarking: false });
  });
  it("is never final while the key is missing, even for a blank sheet", () => {
    expect(gradeSheet([{ ...single, correct: [] }], [], [])).toMatchObject({ complete: false, needsMarking: false });
  });
});

describe("missingKey and sameLayout", () => {
  it("lists question numbers without a key, not written ones", () => {
    expect(missingKey([single, { ...multi, correct: [] }, written])).toEqual([2]);
  });
  it("lets the key change but not the layout", () => {
    expect(sameLayout(sheet, [{ ...single, correct: [4] }, multi, written])).toBe(true);
    expect(sameLayout(sheet, [{ ...single, marks: 2 }, multi, written])).toBe(false);
    expect(sameLayout(sheet, [single, multi])).toBe(false);
  });
});

describe("cleanSheetAnswer", () => {
  it("sorts and dedupes, and allows clearing", () => {
    expect(cleanSheetAnswer(multi, { selected: [3, 0, 3], text: "x" })).toEqual({ selected: [0, 3], text: "" });
    expect(cleanSheetAnswer(single, { selected: [], text: "" })).toEqual({ selected: [], text: "" });
  });
  it("refuses what doesn't fit the question", () => {
    expect(cleanSheetAnswer(single, { selected: [1, 2], text: "" })).toBeNull();
    expect(cleanSheetAnswer(single, { selected: [5], text: "" })).toBeNull();
    expect(cleanSheetAnswer(written, { selected: [], text: "x".repeat(MAX_WRITTEN_LENGTH + 1) })).toBeNull();
  });
});

describe("times", () => {
  const opensAt = fromDateTimeInput("2027-01-10T09:00")!;
  const closesAt = fromDateTimeInput("2027-01-10T11:00")!;
  it("reads and writes the form value in Colombo time", () => {
    expect(opensAt.toISOString()).toBe("2027-01-10T03:30:00.000Z");
    expect(toDateTimeInput(opensAt)).toBe("2027-01-10T09:00");
    expect(fromDateTimeInput("tomorrow")).toBeNull();
    expect(dateTimeLabel(opensAt, "si")).toBe("ජන 10, පෙ.ව. 9.00");
    expect(dateTimeLabel(fromDateTimeInput("2027-01-10T00:05")!, "si")).toBe("ජන 10, පෙ.ව. 12.05");
    expect(dateTimeLabel(fromDateTimeInput("2027-01-10T12:30")!)).toMatch(/12\.30 pm$/);
  });
  it("opens and closes on time, and shows results after the grace", () => {
    expect(sheetPhase({ opensAt, closesAt }, new Date(opensAt.getTime() - 1))).toBe("BEFORE");
    expect(sheetPhase({ opensAt, closesAt }, opensAt)).toBe("OPEN");
    expect(sheetPhase({ opensAt, closesAt }, closesAt)).toBe("CLOSED");
    expect(resultsReleased({ closesAt }, closesAt)).toBe(false);
    expect(resultsReleased({ closesAt }, new Date(closesAt.getTime() + 30_000))).toBe(true);
    expect(resultsReleased({})).toBe(true);
  });
  it("cuts a late starter's time at the closing time", () => {
    expect(sheetDeadline(opensAt, 60, closesAt).getTime() - opensAt.getTime()).toBe(60 * 60_000);
    expect(sheetDeadline(new Date(closesAt.getTime() - 60_000), 60, closesAt)).toEqual(closesAt);
  });
});

describe("sheetGroups", () => {
  const rows = ["1", "2", "3", "4", "5"];
  it("is one untitled group without sections", () => {
    expect(sheetGroups([], rows)).toEqual([{ title: "", start: 0, items: rows }]);
  });
  it("cuts the sheet where each section starts, in any order", () => {
    expect(sheetGroups([{ title: "B", start: 3 }, { title: "A", start: 0 }], rows)).toEqual([
      { title: "A", start: 0, items: ["1", "2", "3"] },
      { title: "B", start: 3, items: ["4", "5"] },
    ]);
  });
  it("keeps questions before the first section, and skips sections past the end", () => {
    expect(sheetGroups([{ title: "B", start: 2 }, { title: "Z", start: 9 }], rows).map((g) => [g.title, g.items.length])).toEqual([["", 2], ["B", 3]]);
  });
});
