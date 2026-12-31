import { expect, test, type Browser, type Page } from "@playwright/test";
import { ObjectId } from "mongodb";
import { db, STUDENT, userId } from "./helpers";

test.use({ storageState: "e2e/.auth/student.json" });
test.describe.configure({ mode: "serial" });

const TITLE = "E2E Mixed MCQ";
const HOUR = 3600_000;
const exams = async () => (await db()).collection("exams");

async function asTeacher(browser: Browser, run: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ storageState: "e2e/.auth/teacher.json" });
  await run(await context.newPage());
  await context.close();
}

let id = "";

test("the teacher builds a paper with one, several and written answers", async ({ browser }) => {
  await asTeacher(browser, async (page) => {
    await page.goto("/admin/exams/new?type=MCQ");
    await page.getByLabel("Title").fill(TITLE);
    await page.getByRole("button", { name: "All students (free)" }).click();
    await page.getByText("Published — students").click();

    await page.getByLabel("Question 1 text").fill("Capital of France?");
    // Two options are enough: take three of the five away.
    for (let i = 0; i < 3; i++) await page.getByLabel("Question 1: remove last option").click();
    await page.getByLabel("Question 1 option A").fill("Paris");
    await page.getByLabel("Question 1 option B").fill("Rome");
    await page.getByLabel("Question 1: mark option A correct").click();

    await page.getByRole("button", { name: "Add question" }).click();
    await page.getByLabel("Question 2 text").fill("Which are even?");
    await page.getByRole("group", { name: "Question 2 kind" }).getByRole("button", { name: "Several" }).click();
    for (const [letter, text] of [["A", "Two"], ["B", "Three"], ["C", "Four"], ["D", "Five"], ["E", "Seven"]]) await page.getByLabel(`Question 2 option ${letter}`).fill(text);
    await page.getByLabel("Question 2: mark option A correct").click();
    await page.getByLabel("Question 2: mark option C correct").click();
    await page.getByLabel("Question 2 marks").fill("2");

    await page.getByRole("button", { name: "Add question" }).click();
    await page.getByRole("group", { name: "Question 3 kind" }).getByRole("button", { name: "Written" }).click();
    await page.getByLabel("Question 3 model answer").fill("Rule by the people");
    await page.getByLabel("Question 3 marks").fill("5");
    await page.getByRole("button", { name: "Create exam" }).click();
    await expect(page.getByText("Question 3 has no question text or picture")).toBeVisible();
    await page.getByLabel("Question 3 text").fill("What is democracy?");
    await page.getByRole("button", { name: "Create exam" }).click();
    await page.waitForURL("**/admin/exams");
  });
  const exam = await (await exams()).findOne({ title: TITLE });
  id = String(exam!._id);
  expect(exam!.totalMarks).toBe(8);
  expect(exam!.opensAt).toBeUndefined();
  expect(exam!.questions.map((q: Record<string, unknown>) => [q.kind, (q.options as string[]).length, q.correctOptionIndex ?? q.correctOptions])).toEqual([["SINGLE", 2, 0], ["MULTI", 5, [0, 2]], ["WRITTEN", 0, undefined]]);
});

test("the student answers all three kinds; choices are marked at once", async ({ page }) => {
  await page.goto(`/dashboard/exams/${id}`);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Start exam" }).click();

  await page.getByRole("radio", { name: /Rome/ }).click();
  await page.getByRole("radio", { name: /Paris/ }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Choose all the right answers")).toBeVisible();
  await expect(page.getByText("2 marks")).toBeVisible();
  await page.getByRole("checkbox", { name: /Two/ }).click();
  await page.getByRole("checkbox", { name: /Four/ }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByLabel("Question 3, written answer").fill("People choose their leaders");
  await expect(page.getByText("3/3 answered")).toBeVisible();
  await expect(page.getByText("All saved")).toBeVisible();
  expect(await page.content()).not.toContain("Rule by the people");

  await page.reload();
  await expect(page.getByRole("radio", { name: /Paris/ })).toBeChecked();
  await page.getByRole("button", { name: "Finish and see my marks" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("Marks so far")).toBeVisible();
  await expect(page.getByText("3/8")).toBeVisible();
  await expect(page.getByText("1 written answer is waiting for the teacher's marks.")).toBeVisible();
});

test("the teacher marks the written answer and the score is final", async ({ page, browser }) => {
  await asTeacher(browser, async (admin) => {
    await admin.goto("/admin/submissions");
    await admin.getByRole("link", { name: new RegExp(TITLE) }).click();
    await expect(admin.getByText("What is democracy?").first()).toBeVisible();
    await admin.getByLabel("Question 3 marks").fill("4");
    await admin.getByRole("button", { name: /Save marks|Save & next/ }).click();
    await expect(admin.getByText("Marks saved.")).toBeVisible();
  });
  await page.goto(`/dashboard/exams/${id}`);
  await expect(page.getByText("Your score")).toBeVisible();
  await expect(page.getByText("88%")).toBeVisible();
  await expect(page.getByText("Rule by the people")).toBeVisible();
});

test("papers and attempts from before mixed questions still work", async ({ page, browser }) => {
  const now = new Date();
  const base = { type: "MCQ", visibility: "PUBLIC", instructions: "", durationMinutes: 30, totalMarks: 2, isPublished: true, createdAt: now, updatedAt: now,
    questions: [{ questionText: "Pick one", options: ["w", "x", "y", "z"], correctOptionIndex: 1, explanation: "" }, { questionText: "Pick two", options: ["w", "x", "y", "z"], correctOptionIndex: 2, explanation: "" }] };
  const done = (await (await exams()).insertOne({ ...base, title: "E2E Old done" })).insertedId;
  const open = (await (await exams()).insertOne({ ...base, title: "E2E Old open" })).insertedId;
  const studentId = new ObjectId(await userId(STUDENT.mobile));
  const sub = { studentId, startedAt: now, deadlineAt: new Date(now.getTime() + HOUR / 2), totalMarks: 2, mcqAnswers: [{ questionIndex: 0, selectedOptionIndex: 1 }], essayImageR2Keys: [], createdAt: now, updatedAt: now };
  await (await db()).collection("submissions").insertMany([
    { ...sub, examId: done, status: "GRADED", score: 1, submittedAt: now, gradedAt: now },
    { ...sub, examId: open, status: "IN_PROGRESS" },
  ]);

  await page.goto(`/dashboard/exams/${done}`);
  await expect(page.getByText("50%")).toBeVisible();
  await page.goto(`/dashboard/exams/${open}`);
  await expect(page.getByText("1/2 answered")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("radio", { name: /y/ }).click();
  await expect(page.getByText("All saved")).toBeVisible();
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("100%")).toBeVisible();

  // The teacher can still save an old paper that students sat.
  await asTeacher(browser, async (admin) => {
    await admin.goto(`/admin/exams/${done}`);
    await admin.getByLabel("Title").fill("E2E Old renamed");
    await admin.getByRole("button", { name: "Save changes" }).click();
    await admin.waitForURL("**/admin/exams");
    await expect(admin.getByText("E2E Old renamed")).toBeVisible();
  });
});

test("an MCQ paper with a closing time keeps the marks until then", async ({ page }) => {
  const now = Date.now();
  const paper = await (await exams()).insertOne({ title: "E2E Dated MCQ", type: "MCQ", visibility: "PUBLIC", instructions: "", durationMinutes: 30, totalMarks: 1, isPublished: true,
    questions: [{ questionText: "Pick x", kind: "SINGLE", options: ["w", "x"], correctOptionIndex: 1, marks: 1, explanation: "Because." }], opensAt: new Date(now - HOUR), closesAt: new Date(now + HOUR), createdAt: new Date(), updatedAt: new Date() });
  await page.goto(`/dashboard/exams/${paper.insertedId}`);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Start exam" }).click();
  await page.getByRole("radio", { name: /x/ }).click();
  await page.getByRole("button", { name: "Finish and send" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("Your answers are sent")).toBeVisible();
  await expect(page.getByText("100%")).toBeHidden();
  await (await exams()).updateOne({ _id: paper.insertedId }, { $set: { closesAt: new Date(now - 60_000) } });
  await page.reload();
  await expect(page.getByText("100%")).toBeVisible();
});
