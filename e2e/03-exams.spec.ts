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
});

test("an essay answer is photographed, sent and marked by the teacher", async ({ page, browser }) => {
  const id = await seedExam({ title: "E2E Essay", type: "ESSAY", durationMinutes: 60, totalMarks: 50, questions: [] });

  await page.goto(`/dashboard/exams/${id}`);
  await page.locator('input[type="file"][multiple]').setInputFiles("e2e/fixtures/page.jpg");
  await page.getByRole("button", { name: "Send 1 page" }).click();
  await expect(page.getByText("Answers sent.")).toBeVisible();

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
