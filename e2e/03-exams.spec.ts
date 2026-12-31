import { expect, test } from "@playwright/test";
import { ObjectId } from "mongodb";
import { BATCH, currentMonth, db, STUDENT, userId } from "./helpers";

test.use({ storageState: "e2e/.auth/student.json" });

/** Exams are seeded straight into the database: the builder has its own checks. */
async function seedExam(doc: Record<string, unknown>) {
  const database = await db();
  const batch = await database.collection("batches").findOne({ title: BATCH.title });
  const now = new Date();
  const res = await database.collection("exams").insertOne({
    visibility: "PAID",
    batchId: batch!._id,
    month: currentMonth(),
    instructions: "",
    isPublished: true,
    createdAt: now,
    updatedAt: now,
    ...doc,
  });
  return String(res.insertedId);
}

test("a timed MCQ paper is marked at once", async ({ page }) => {
  const id = await seedExam({
    title: "E2E MCQ",
    type: "MCQ",
    durationMinutes: 10,
    totalMarks: 3,
    questions: [
      { questionText: "Two plus two?", options: ["3", "4", "5", "6"], correctOptionIndex: 1, explanation: "Count them." },
      { questionText: "Capital of Sri Lanka?", options: ["Kandy", "Galle", "Sri Jayawardenepura Kotte", "Jaffna"], correctOptionIndex: 2, explanation: "" },
      { questionText: "Pick C.", options: ["A", "B", "C", "D"], correctOptionIndex: 2, explanation: "" },
    ],
  });

  await page.goto(`/dashboard/exams/${id}`);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Start exam" }).click();

  await page.getByRole("radio", { name: /4/ }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("radio", { name: /Kandy/ }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("radio", { name: /^C\s*C$/ }).click();
  await expect(page.getByText("3/3 answered")).toBeVisible();
  await expect(page.getByText("All saved")).toBeVisible();

  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("Your score")).toBeVisible();
  await expect(page.getByText("67%")).toBeVisible();
  await expect(page.getByText("Explanation:")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "2 Right" })).toBeVisible();

  // Only the question that went wrong.
  await page.getByRole("radio", { name: "To revise (1)" }).click();
  await expect(page.getByText("Capital of Sri Lanka?")).toBeVisible();
  await expect(page.getByText("Two plus two?")).toBeHidden();
  await page.getByRole("radio", { name: "All answers" }).click();
  await expect(page.getByText("Two plus two?")).toBeVisible();
});

test("the clock warns near the end, and the buttons stay in reach on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const options = ["One", "Two", "Three", "Four", "Five", "Six"];
  const id = await seedExam({ title: "E2E Low time", type: "MCQ", durationMinutes: 10, totalMarks: 2, questions: ["First?", "Second?"].map((questionText) => ({ questionText, options, correctOptionIndex: 0, explanation: "" })) });
  const exam = { examId: new ObjectId(id), studentId: new ObjectId(await userId(STUDENT.mobile)) };
  const submissions = (await db()).collection("submissions");
  await submissions.insertOne({ ...exam, status: "IN_PROGRESS", startedAt: new Date(), deadlineAt: new Date(Date.now() + 4 * 60_000), totalMarks: 2, sheetAnswers: [], createdAt: new Date(), updatedAt: new Date() });

  await page.goto(`/dashboard/exams/${id}`);
  await expect(page.getByText("Less than 5 minutes left")).toBeVisible();
  // The last answers are under the fold; Next is on the screen without scrolling.
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeInViewport({ ratio: 1 });
  await page.getByRole("radio", { name: /Six/ }).click();
  await expect(page.getByText("1/2 answered")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Second?")).toBeInViewport();
  await page.getByRole("button", { name: "Jump to a question" }).click();
  await page.getByRole("button", { name: "Question 1, answered" }).click();
  await expect(page.getByRole("radio", { name: /Six/ })).toBeChecked();

  await submissions.updateOne(exam, { $set: { deadlineAt: new Date(Date.now() + 50_000) } });
  await page.reload();
  await expect(page.getByText("Less than 1 minute left")).toBeVisible();
});

test("an essay answer is photographed, sent and marked by the teacher", async ({ page, browser }) => {
  const id = await seedExam({ title: "E2E Essay", type: "ESSAY", durationMinutes: 60, totalMarks: 50, questions: [] });

  await page.goto(`/dashboard/exams/${id}`);
  await page.locator('input[type="file"][multiple]').setInputFiles("e2e/fixtures/page.jpg");
  await page.getByRole("button", { name: "Send 1 page" }).click();
  await expect(page.getByText(/^Answers sent\./)).toBeVisible();

  const sub = await (await db()).collection("submissions").findOne({ examId: new ObjectId(id), studentId: new ObjectId(await userId(STUDENT.mobile)) });
  expect(sub?.status).toBe("SUBMITTED");
  const subId = String(sub!._id);

  const teacher = await browser.newContext({ storageState: "e2e/.auth/teacher.json" });
  const admin = await teacher.newPage();
  await admin.goto(`/admin/submissions/${subId}`);
  await admin.getByLabel("Marks").fill("38");
  await admin.getByLabel("Feedback to the student").fill("Good structure. Add more examples.");
  await admin.getByRole("button", { name: /Save marks|Save & next/ }).click();
  await expect(admin.getByText(/saved|marked/i).first()).toBeVisible();
  await teacher.close();

  await page.reload();
  await expect(page.getByText("Your marks")).toBeVisible();
  await expect(page.getByText("Good structure. Add more examples.")).toBeVisible();
});
