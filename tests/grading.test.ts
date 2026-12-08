import { describe, expect, it } from "vitest";
import { gradeMcq, percent } from "@/lib/exams/grading";

const questions = [{ correctOptionIndex: 0 }, { correctOptionIndex: 2 }, { correctOptionIndex: 4 }];

describe("gradeMcq", () => {
  it("counts one mark per correct answer", () => {
    expect(gradeMcq(questions, [{ questionIndex: 0, selectedOptionIndex: 0 }, { questionIndex: 1, selectedOptionIndex: 1 }, { questionIndex: 2, selectedOptionIndex: 4 }])).toEqual({ score: 2, totalMarks: 3 });
  });
  it("treats unanswered questions as wrong", () => {
    expect(gradeMcq(questions, [])).toEqual({ score: 0, totalMarks: 3 });
  });
  it("uses the last saved answer for a question", () => {
    expect(gradeMcq(questions, [{ questionIndex: 0, selectedOptionIndex: 3 }, { questionIndex: 0, selectedOptionIndex: 0 }]).score).toBe(1);
  });
  it("ignores answers to questions that don't exist", () => {
    expect(gradeMcq(questions, [{ questionIndex: 9, selectedOptionIndex: 0 }]).score).toBe(0);
  });
});

describe("percent", () => {
  it("rounds", () => expect(percent(2, 3)).toBe(67));
  it("is null without marks", () => expect(percent(null, 10)).toBeNull());
  it("is null with zero total", () => expect(percent(0, 0)).toBeNull());
});
