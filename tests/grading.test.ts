import { describe, expect, it } from "vitest";
import { percent } from "@/lib/exams/grading";
import { gradeSheet, questionLine, readAnswers } from "@/lib/exams/sheet";

const options = ["a", "b", "c", "d", "e"];
/** As stored before D-42: no kind, no marks. */
const old = [{ options, correctOptionIndex: 0 }, { options, correctOptionIndex: 2 }, { options, correctOptionIndex: 4 }].map(questionLine);
const grade = (mcqAnswers: { questionIndex: number; selectedOptionIndex: number }[]) => gradeSheet(old, readAnswers({ mcqAnswers }), []);

describe("MCQ papers from before D-42", () => {
  it("counts one mark per correct answer", () => {
    expect(grade([{ questionIndex: 0, selectedOptionIndex: 0 }, { questionIndex: 1, selectedOptionIndex: 1 }, { questionIndex: 2, selectedOptionIndex: 4 }])).toMatchObject({ score: 2, totalMarks: 3, complete: true });
  });
  it("treats unanswered questions as wrong", () => {
    expect(grade([])).toMatchObject({ score: 0, totalMarks: 3, complete: true, needsMarking: false });
  });
  it("uses the last saved answer for a question", () => {
    expect(grade([{ questionIndex: 0, selectedOptionIndex: 3 }, { questionIndex: 0, selectedOptionIndex: 0 }]).score).toBe(1);
  });
  it("ignores answers to questions that don't exist", () => {
    expect(grade([{ questionIndex: 9, selectedOptionIndex: 0 }]).score).toBe(0);
  });
  it("lets an answer given after the change replace the old one", () => {
    const sub = { mcqAnswers: [{ questionIndex: 0, selectedOptionIndex: 3 }], sheetAnswers: [{ questionIndex: 0, selected: [0], text: "" }] };
    expect(gradeSheet(old, readAnswers(sub), []).score).toBe(1);
  });
});

describe("questionLine", () => {
  it("reads each kind of question", () => {
    expect(questionLine({ kind: "SINGLE", options, correctOptionIndex: 1, marks: 2 })).toMatchObject({ kind: "SINGLE", correct: [1], marks: 2, optionCount: 5 });
    expect(questionLine({ kind: "MULTI", options, correctOptions: [0, 3], marks: 3 })).toMatchObject({ kind: "MULTI", correct: [0, 3], marks: 3 });
    expect(questionLine({ kind: "WRITTEN", options: [], marks: 5, explanation: "Rule by the people" })).toMatchObject({ kind: "WRITTEN", correct: [], optionCount: 0, modelAnswer: "Rule by the people" });
  });
});

describe("percent", () => {
  it("rounds", () => expect(percent(2, 3)).toBe(67));
  it("is null without marks", () => expect(percent(null, 10)).toBeNull());
  it("is null with zero total", () => expect(percent(0, 0)).toBeNull());
});
