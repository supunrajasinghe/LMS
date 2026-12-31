import { expect, test } from "@playwright/test";
import { ObjectId } from "mongodb";
import { db, STUDENT, userId } from "./helpers";

// The teacher's waiting work (plan 0002 step 6).
test.use({ storageState: "e2e/.auth/teacher.json" });

const FIRST = "E2E Oldest essay";
const SECOND = "E2E Other essay";
/** Older than anything the other tests send in, so these come first. */
const day = (n: number) => new Date(Date.UTC(2020, 0, n));

async function essay(title: string, days: number[]) {
  const d = await db();
  const base = { createdAt: day(1), updatedAt: day(1) };
  const { insertedId: examId } = await d.collection("exams").insertOne({ ...base, title, type: "ESSAY", visibility: "PUBLIC", instructions: "", durationMinutes: 30, totalMarks: 50, isPublished: true, questions: [] });
  const ids: string[] = [];
  for (const n of days) {
    // One answer for each student and paper, so the others belong to students who have since left.
    const studentId = ids.length ? new ObjectId() : new ObjectId(await userId(STUDENT.mobile));
    ids.push(String((await d.collection("submissions").insertOne({ ...base, examId, studentId, status: "SUBMITTED", essayImageR2Keys: [], submittedAt: day(n) })).insertedId));
  }
  return { examId: String(examId), ids };
}

test("waiting answers come first, paper by paper, and marks stay in reach on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const first = await essay(FIRST, [1, 3]);
  const second = await essay(SECOND, [2]);
  const count = await (await db()).collection("submissions").countDocuments({ status: "SUBMITTED", needsMarking: { $ne: false } });

  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Waiting for you" })).toBeVisible();
  const bar = page.getByRole("navigation").last();
  await expect(bar.getByRole("link", { name: /Marking/ })).toContainText(String(count));
  await page.getByRole("link", { name: /Answers to mark.*Start marking/ }).click();

  // A paper with several answers opens its list; one with a single answer opens the answer.
  await expect(page.getByRole("link", { name: new RegExp(`${FIRST}.*2 to mark`) })).toHaveAttribute("href", `/admin/submissions?status=SUBMITTED&exam=${first.examId}`);
  await expect(page.getByRole("link", { name: new RegExp(`${SECOND}.*1 to mark`) })).toHaveAttribute("href", `/admin/submissions/${second.ids[0]}`);

  await page.getByRole("link", { name: /Oldest: Jan 1.*Start marking/ }).click();
  await page.waitForURL(`**/submissions/${first.ids[0]}`);
  await expect(page.getByText(`${count - 1} more waiting`)).toBeVisible();
  await expect(page.getByRole("button", { name: "Save & next" })).toBeInViewport();
  await page.getByLabel("Marks").fill("60");
  await expect(page.getByText("Between 0 and 50.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save & next" })).toBeDisabled();

  // Enter saves. The next one is of the same paper, though the other paper's is older.
  await page.getByLabel("Marks").fill("31");
  await page.getByLabel("Marks").press("Enter");
  await page.waitForURL(`**/submissions/${first.ids[1]}`);
  await expect(page.getByText(`${count - 2} more waiting`)).toBeVisible();
  await page.getByLabel("Marks").fill("22");
  await page.getByRole("button", { name: "Save & next" }).click();
  await page.waitForURL(`**/submissions/${second.ids[0]}`);

  const marked = await (await db()).collection("submissions").find({ examId: new ObjectId(first.examId) }).sort({ submittedAt: 1 }).toArray();
  expect(marked.map((s) => [s.status, s.score])).toEqual([["GRADED", 31], ["GRADED", 22]]);
});

test("delete waits behind a button, and asks", async ({ page }) => {
  await (await db()).collection("materials").insertOne({ createdAt: new Date(), updatedAt: new Date(), title: "E2E delete me", description: "", type: "VIDEO", visibility: "PUBLIC", videoUrl: "https://youtu.be/aqz-KE-bpKQ", isPublished: true });
  await page.goto("/admin/materials");
  await expect(page.getByRole("link", { name: "Edit E2E delete me" })).toBeVisible();
  page.once("dialog", (d) => void d.dismiss());
  await page.getByRole("button", { name: "More for E2E delete me" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page.getByText("E2E delete me")).toBeVisible();

  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "More for E2E delete me" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page.getByText("E2E delete me")).toHaveCount(0);
});

test("teacher pages fit a small phone in both languages", async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const lang of ["en", "si"]) {
    await context.addCookies([{ name: "lms_lang", value: lang, url: test.info().project.use.baseURL! }]);
    for (const path of ["", "/payments", "/payments?tab=cash", "/payments?tab=history", "/submissions", "/exams", "/materials", "/students", "/settings"]) {
      await page.goto(`/admin${path}`);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(extra, `${lang} ${path} scrolls sideways`).toBeLessThanOrEqual(0);
    }
  }
});
