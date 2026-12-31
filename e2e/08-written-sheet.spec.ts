import { expect, test, type Browser, type Page } from "@playwright/test";
import { ObjectId } from "mongodb";
import { db } from "./helpers";

test.use({ storageState: "e2e/.auth/student.json" });
test.describe.configure({ mode: "serial" });

const TITLE = "E2E Written sheet";
const HOUR = 3600_000;
const exams = async () => (await db()).collection("exams");
/** A datetime-local value in Colombo time. */
const at = (offset: number) => new Date(Date.now() + offset + 5.5 * HOUR).toISOString().slice(0, 16);

async function asTeacher(browser: Browser, run: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ storageState: "e2e/.auth/teacher.json" });
  await run(await context.newPage());
  await context.close();
}

let id = "";
const LONG = "Democracy is rule by the people. ".repeat(150).trim(); // past the old 2,000 limit

test("the teacher makes a write-only sheet with sections", async ({ browser }) => {
  await asTeacher(browser, async (page) => {
    await page.goto("/admin/exams/new?type=SHEET");
    await page.getByLabel("Paper name").fill(TITLE);
    await page.getByRole("button", { name: "All students (free)" }).click();
    await page.getByLabel("Opens").fill(at(-HOUR));
    await page.getByLabel("Closes").fill(at(2 * HOUR));
    await page.getByText("Published — students").click();
    await page.getByLabel("Number of questions").fill("3");
    await page.getByRole("group", { name: "Kind for every question" }).getByRole("button", { name: "Written" }).click();
    await page.getByRole("group", { name: "Writing space for each" }).getByRole("button", { name: "Short" }).click();
    await page.getByLabel("Marks for each").fill("5");
    await page.getByRole("group", { name: "Question 3 writing space" }).getByRole("button", { name: "Long" }).click();
    await page.getByLabel("Question 3 marks").fill("20");

    await page.getByRole("button", { name: "Add section" }).click();
    await page.getByRole("button", { name: "Add section" }).click();
    await expect(page.getByLabel("Section 2 name")).toHaveValue("Section B");
    await page.getByLabel("Section 2 name").fill("Section B: Essay");
    await page.getByLabel("Section 2 first question").fill("7");
    await page.getByRole("button", { name: "Create answer sheet" }).click();
    await expect(page.getByText("“Section B: Essay” must start at a question from 1 to 3")).toBeVisible();
    await page.getByLabel("Section 2 first question").fill("3");
    await page.getByRole("button", { name: "Create answer sheet" }).click();
    await page.waitForURL("**/admin/exams");
  });
  const exam = await (await exams()).findOne({ title: TITLE });
  id = String(exam!._id);
  expect(exam!.totalMarks).toBe(30);
  expect(exam!.sheetSections).toEqual([{ title: "Section A", start: 0 }, { title: "Section B: Essay", start: 2 }]);
  expect(exam!.sheet.map((q: { kind: string; space: string }) => [q.kind, q.space])).toEqual([["WRITTEN", "SHORT"], ["WRITTEN", "SHORT"], ["WRITTEN", "LONG"]]);
});

test("the student sees only sections and writing spaces", async ({ page }) => {
  await page.goto(`/dashboard/exams/${id}`);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Start exam" }).click();
  await expect(page.getByRole("heading", { name: "Section A" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Section B: Essay" })).toBeVisible();
  await expect(page.getByText("1 question · 20 marks")).toBeVisible();
  const height = async (n: number) => (await page.getByLabel(`Question ${n}, written answer`).boundingBox())!.height;
  expect(await height(3)).toBeGreaterThan(4 * (await height(1)));

  await page.getByLabel("Question 1, written answer").fill("Aristotle");
  await page.getByLabel("Question 3, written answer").fill(LONG);
  await expect(page.getByText("2/3 answered")).toBeVisible();
  await expect(page.getByText("All saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Question 3, written answer")).toHaveValue(LONG);
  await page.getByRole("button", { name: "Finish and send" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Finish" }).click();
  await expect(page.getByText("You answered 2 of 3.")).toBeVisible();
});

test("marking and results follow the sections", async ({ page, browser }) => {
  await asTeacher(browser, async (admin) => {
    await admin.goto("/admin/submissions");
    await admin.getByRole("link", { name: new RegExp(TITLE) }).click();
    await expect(admin.getByText("Section B: Essay · Question 3")).toBeVisible();
    await admin.getByLabel("Question 1 marks").fill("5");
    await admin.getByLabel("Question 3 marks").fill("10");
    await admin.getByRole("button", { name: /Save marks|Save & next/ }).click();
    await expect(admin.getByText("Marks saved.")).toBeVisible();

    // Names are only looks: they may change after students started.
    await admin.goto(`/admin/exams/${id}`);
    await expect(admin.getByLabel("Number of questions")).toBeDisabled();
    await admin.getByLabel("Section 1 name").fill("Part One");
    await admin.getByRole("button", { name: "Save changes" }).click();
    await admin.waitForURL("**/admin/exams");
  });
  await (await exams()).updateOne({ _id: new ObjectId(id) }, { $set: { closesAt: new Date(Date.now() - 60_000) } });
  await page.goto(`/dashboard/exams/${id}`);
  await expect(page.getByText("50%")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Part One" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Section B: Essay" })).toBeVisible();
});
