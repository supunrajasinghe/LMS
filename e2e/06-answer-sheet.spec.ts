import { expect, test, type Page } from "@playwright/test";
import { ObjectId } from "mongodb";
import { db, STUDENT, userId } from "./helpers";

test.use({ storageState: "e2e/.auth/student.json" });
test.describe.configure({ mode: "serial" });

const TITLE = "E2E Answer sheet";
const HOUR = 3600_000;
const exams = async () => (await db()).collection("exams");
/** A datetime-local value in Colombo time. */
const at = (offset: number) => new Date(Date.now() + offset + 5.5 * HOUR).toISOString().slice(0, 16);

async function asTeacher(browser: import("@playwright/test").Browser, run: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ storageState: "e2e/.auth/teacher.json" });
  await run(await context.newPage());
  await context.close();
}

/** An answer sheet straight in the database. */
async function seedSheet(doc: Record<string, unknown>) {
  const now = new Date();
  const res = await (await exams()).insertOne({
    type: "SHEET", visibility: "PUBLIC", instructions: "", durationMinutes: 30, totalMarks: 1, isPublished: true, questions: [],
    sheet: [{ kind: "SINGLE", optionCount: 4, marks: 1, correct: [0], modelAnswer: "" }],
    opensAt: new Date(now.getTime() - HOUR), closesAt: new Date(now.getTime() + HOUR), createdAt: now, updatedAt: now, ...doc,
  });
  return res.insertedId;
}

let id = "";

test("the teacher lays out a sheet without the questions", async ({ browser }) => {
  await asTeacher(browser, async (page) => {
    await page.goto("/admin/exams");
    await page.getByRole("link", { name: "New answer sheet" }).click();
    await page.getByLabel("Paper name").fill(TITLE);
    await page.getByRole("button", { name: "All students (free)" }).click();
    await page.getByLabel("Time limit (minutes)").fill("30");
    await page.getByLabel("Opens").fill(at(-HOUR));
    await page.getByLabel("Closes").fill(at(-2 * HOUR));
    await page.getByText("Published — students").click();
    await page.getByLabel("Number of questions").fill("4");
    await page.getByRole("button", { name: "4", exact: true }).click();
    await page.getByRole("group", { name: "Question 2 kind" }).getByRole("button", { name: "Several" }).click();
    await page.getByLabel("Question 2 marks").fill("2");
    await page.getByRole("group", { name: "Question 3 kind" }).getByRole("button", { name: "Written" }).click();
    await page.getByLabel("Question 3 marks").fill("5");
    await page.getByLabel("Question 3 model answer").fill("Secret model answer");
    await page.getByLabel("Question 1: 2 is right").click();

    // A mistake in the times keeps the whole sheet as it was.
    await page.getByRole("button", { name: "Create answer sheet" }).click();
    await expect(page.getByText("It must close after it opens")).toBeVisible();
    await expect(page.getByLabel("Question 1: 2 is right")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Paper name")).toHaveValue(TITLE);
    await page.getByLabel("Closes").fill(at(2 * HOUR));
    await page.getByRole("button", { name: "Create answer sheet" }).click();
    await page.waitForURL("**/admin/exams");
    await expect(page.getByText("Answer sheet · 4 Q · 30 min")).toBeVisible();
    await expect(page.getByText("answer key not complete")).toBeVisible();
  });
  const exam = await (await exams()).findOne({ title: TITLE });
  id = String(exam!._id);
  expect(exam!.totalMarks).toBe(9);
  expect(exam!.sheet.map((q: { kind: string; optionCount: number }) => [q.kind, q.optionCount])).toEqual([["SINGLE", 4], ["MULTI", 4], ["WRITTEN", 0], ["SINGLE", 4]]);
});

test("the student fills in the sheet and sees no marks before it closes", async ({ page }) => {
  await page.goto(`/dashboard/exams/${id}`);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Start exam" }).click();

  await page.getByRole("radio", { name: "Question 1, option 1" }).click();
  await page.getByRole("radio", { name: "Question 1, option 2" }).click();
  await page.getByRole("checkbox", { name: "Question 2, option 1" }).click();
  await page.getByRole("checkbox", { name: "Question 2, option 3" }).click();
  // Text that MongoDB would read as a field path must be stored as written.
  await page.getByLabel("Question 3, written answer").fill("$score is my answer");
  await expect(page.getByText("3/4 answered")).toBeVisible();
  await expect(page.getByText("All saved")).toBeVisible();
  expect(await page.content()).not.toContain("Secret model answer");

  await page.reload();
  await expect(page.getByRole("radio", { name: "Question 1, option 2" })).toBeChecked();
  await expect(page.getByLabel("Question 3, written answer")).toHaveValue("$score is my answer");

  await page.getByRole("button", { name: "Finish and send" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("Your answers are sent")).toBeVisible();
  await expect(page.getByText("You answered 3 of 4.")).toBeVisible();
  expect(await page.content()).not.toContain("Secret model answer");
});

test("the teacher enters the key and marks the written answer", async ({ page, browser }) => {
  await asTeacher(browser, async (admin) => {
    await admin.goto(`/admin/exams/${id}`);
    await expect(admin.getByLabel("Number of questions")).toBeDisabled();
    await admin.getByLabel("Question 2: 1 is right").click();
    await admin.getByLabel("Question 2: 3 is right").click();
    await admin.getByLabel("Question 4: 4 is right").click();
    await admin.getByRole("button", { name: "Save changes" }).click();
    await admin.waitForURL("**/admin/exams");

    await admin.goto("/admin/submissions");
    await admin.getByRole("link", { name: new RegExp(TITLE) }).click();
    await expect(admin.getByText("$score is my answer").first()).toBeVisible();
    await admin.getByLabel("Question 3 marks").fill("6");
    await expect(admin.getByText("Between 0 and 5.")).toBeVisible();
    await admin.getByLabel("Question 3 marks").fill("3.5");
    await admin.getByLabel("Feedback to the student").fill("Name the article too.");
    await admin.getByRole("button", { name: /Save marks|Save & next/ }).click();
    await expect(admin.getByText("Marks saved.")).toBeVisible();
  });
  const sub = await (await db()).collection("submissions").findOne({ examId: new ObjectId(id) });
  expect(sub).toMatchObject({ status: "GRADED", score: 6.5, totalMarks: 9, needsMarking: false });

  // Marked, but the paper is still open: nothing shows yet.
  await page.goto("/dashboard/exams?tab=waiting");
  await expect(page.getByRole("link", { name: new RegExp(TITLE) })).toContainText("Sent, waiting for marks");
  await page.goto(`/dashboard/exams/${id}`);
  await expect(page.getByText("Your answers are sent")).toBeVisible();
  await expect(page.getByText("Your score")).toBeHidden();
});

test("results show after closing, and a corrected key marks again", async ({ page, browser }) => {
  await (await exams()).updateOne({ _id: new ObjectId(id) }, { $set: { closesAt: new Date(Date.now() - 60_000), updatedAt: new Date() } });
  await page.goto(`/dashboard/exams/${id}`);
  await expect(page.getByText("Your score")).toBeVisible();
  await expect(page.getByText("72%")).toBeVisible();
  await expect(page.getByText("Name the article too.")).toBeVisible();
  await expect(page.getByText("Secret model answer")).toBeVisible();

  await asTeacher(browser, async (admin) => {
    await admin.goto(`/admin/exams/${id}`);
    await admin.getByLabel("Question 1: 3 is right").click();
    await admin.getByRole("button", { name: "Save changes" }).click();
    await admin.waitForURL("**/admin/exams");
  });
  await page.reload();
  await expect(page.getByText("61%")).toBeVisible();
});

test("a paper can't be started early or late, and a closed tab is handed in", async ({ page, browser }) => {
  const early = await seedSheet({ title: "E2E Early sheet", opensAt: new Date(Date.now() + HOUR), closesAt: new Date(Date.now() + 2 * HOUR) });
  const late = await seedSheet({ title: "E2E Late sheet", closesAt: new Date(Date.now() - 60_000) });
  const left = await seedSheet({ title: "E2E Left sheet" });
  const student = new ObjectId(await userId(STUDENT.mobile));
  const past = new Date(Date.now() - 40 * 60_000);
  await (await db()).collection("submissions").insertOne({
    examId: left, studentId: student, status: "IN_PROGRESS", startedAt: past, deadlineAt: new Date(past.getTime() + 30 * 60_000), totalMarks: 1,
    sheetAnswers: [{ questionIndex: 0, selected: [0], text: "" }], createdAt: past, updatedAt: past,
  });

  await page.goto(`/dashboard/exams/${early}`);
  await expect(page.getByText("This paper opens on")).toBeVisible();
  await expect(page.getByRole("button", { name: "Start exam" })).toBeHidden();
  await page.goto(`/dashboard/exams/${late}`);
  await expect(page.getByText("This paper has closed")).toBeVisible();

  await asTeacher(browser, async (admin) => {
    await admin.goto(`/admin/submissions?status=GRADED&exam=${left}`);
    await expect(admin.getByText("1/1 · 100%")).toBeVisible();
  });
});
