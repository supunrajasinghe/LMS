import { expect, it } from "vitest";
import { Exam } from "@/models/Exam";

it("accepts an MCQ question that is only a picture", () => {
  const exam = new Exam({ title: "Maps", type: "MCQ", visibility: "PUBLIC", durationMinutes: 10, totalMarks: 1, questions: [{ questionText: "", questionImageR2Key: "k.webp", options: ["a", "b"], correctOptionIndex: 0 }] });
  expect(exam.validateSync()).toBeUndefined();
});
