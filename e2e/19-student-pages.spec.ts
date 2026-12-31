import { expect, test } from "@playwright/test";
import { ObjectId } from "mongodb";
import { currentMonth, db, e164, STUDENT } from "./helpers";

// Home, Exams and Classes in the app's order (plan 0002, step 2).
test.use({ storageState: "e2e/.auth/student.json" });

const NEXT = "E2E running paper with quite a long name that must not be cut on a phone";
const MARKED = "E2E marked paper";
const MISSED = "E2E missed paper";
const ids = { next: new ObjectId(), marked: new ObjectId(), missed: new ObjectId() };
const batch = new ObjectId();
const MINE = "E2E my batch";
const OTHER = "E2E other year batch";

test.beforeAll(async () => {
  const d = await db();
  const student = (await d.collection("auth_user").findOne({ phoneNumber: e164(STUDENT.mobile) }))!._id;
  const now = Date.now();
  const at = (minutes: number) => new Date(now + minutes * 60_000);
  const paper = { type: "SHEET", visibility: "STUDENTS", studentIds: [student], batchIds: [], durationMinutes: 20, totalMarks: 4, isPublished: true, sections: [{ title: "", kind: "SINGLE", count: 4, optionCount: 4, marks: 1 }], questions: [], createdAt: at(0), updatedAt: at(0) };
  await d.collection("exams").insertMany([
    { ...paper, _id: ids.next, title: NEXT, opensAt: at(-10), closesAt: at(10) },
    { ...paper, _id: ids.marked, title: MARKED, opensAt: at(-90), closesAt: at(-30) },
    { ...paper, _id: ids.missed, title: MISSED, opensAt: at(-90), closesAt: at(-30) },
  ]);
  await d.collection("submissions").insertMany([
    { examId: ids.next, studentId: student, status: "IN_PROGRESS", startedAt: at(-5), deadlineAt: at(10), createdAt: at(-5), updatedAt: at(-5) },
    { examId: ids.marked, studentId: student, status: "GRADED", score: 3, totalMarks: 4, submittedAt: at(-40), createdAt: at(-60), updatedAt: at(-40) },
  ]);
  const klass = { description: "", examYear: "2040", monthlyFee: 1500, isActive: true, createdAt: at(0), updatedAt: at(0) };
  await d.collection("batches").insertMany([{ ...klass, _id: batch, title: MINE }, { ...klass, title: OTHER }]);
  await d.collection("student_cards").insertMany(
    [currentMonth(), "2026-01"].map((month, i) => ({ studentId: student, batchId: batch, month, status: i ? "EXPIRED" : "ACTIVE", createdAt: at(0), updatedAt: at(0) })),
  );
});

test.afterAll(async () => {
  const d = await db();
  const all = Object.values(ids);
  await d.collection("exams").deleteMany({ _id: { $in: all } });
  await d.collection("submissions").deleteMany({ examId: { $in: all } });
  await d.collection("batches").deleteMany({ title: { $in: [MINE, OTHER] } });
  await d.collection("student_cards").deleteMany({ batchId: batch });
});

test("the paper to go on with comes first on Home", async ({ page }) => {
  await page.goto("/dashboard");
  const next = page.getByRole("link", { name: NEXT }).first();
  await expect(next).toContainText("In progress");
  await expect(next).toContainText("Continue");
  // Only once: not again under "To do".
  await expect(page.getByRole("link", { name: NEXT })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Latest marks" })).toBeVisible();
  await expect(page.getByText(/^STU-/)).toBeVisible();
  await next.click();
  await page.waitForURL(`**/dashboard/exams/${ids.next}`);
});

test("exam tabs keep their own address", async ({ page }) => {
  await page.goto("/dashboard/exams");
  const tabs = page.getByRole("navigation", { name: "Exams" });
  await expect(tabs.getByRole("link", { name: /^To do/ })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("main").getByRole("listitem").first()).toContainText(NEXT);
  await expect(page.getByText(MARKED)).toHaveCount(0);

  await tabs.getByRole("link", { name: /^Results/ }).click();
  await page.waitForURL("**/dashboard/exams?tab=results");
  await expect(page.getByRole("link", { name: MARKED })).toContainText("75%");
  await expect(page.getByRole("heading", { name: "Closed" })).toBeVisible();
  await expect(page.getByRole("link", { name: MISSED })).toContainText("Closed, not done");
  await page.reload();
  await expect(tabs.getByRole("link", { name: /^Results/ })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText(NEXT)).toHaveCount(0);
});

test("Classes shows this month first and folds other batches", async ({ page }) => {
  await page.goto("/dashboard/classes");
  const mine = page.locator("section").filter({ has: page.getByRole("heading", { name: MINE }) }).last();
  await expect(mine.getByRole("link").first()).toContainText("This month");
  await expect(mine.getByRole("link").first()).toHaveAttribute("href", new RegExp(`/${currentMonth()}$`));
  await expect(mine.getByText("1 of 2 months open")).toBeVisible();

  const other = page.locator("details").filter({ hasText: OTHER });
  await expect(other.getByRole("link").first()).toBeHidden();
  await other.locator("summary").click();
  await expect(other.getByRole("link").first()).toContainText("Pay to unlock");
  await expect(other.getByRole("link").first()).toHaveAttribute("href", new RegExp(`/dashboard/payments\\?batch=\\w+&month=${currentMonth()}$`));
});
