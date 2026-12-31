import { expect, test, type BrowserContext } from "@playwright/test";
import { adminSi } from "../src/lib/i18n/admin-si";
import { BATCH, db } from "./helpers";

// The teacher area in Sinhala (plan 0001 D-53).
const inSinhala = async (context: BrowserContext) =>
  context.addCookies([{ name: "lms_lang", value: "si", url: test.info().project.use.baseURL! }]);

/** English sentences of the teacher area; single words, and the example another spec posts, are someone's own text. */
const SENTENCES = Object.keys(adminSi).filter((k) => k.split(" ").length > 2 && !k.includes("{") && k !== "No class this Saturday");

test("every teacher page is in Sinhala", async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ storageState: "e2e/.auth/teacher.json" });
  await inSinhala(context);
  const page = await context.newPage();
  const id = async (name: string, filter = {}) => String((await (await db()).collection(name).findOne(filter))?._id);
  const paths = [
    "", "/batches", `/batches/${await id("batches")}`, "/materials", "/materials/new", "/exams", "/exams/new?type=MCQ", "/exams/new?type=ESSAY",
    "/exams/new?type=SHEET", "/submissions", "/submissions?status=GRADED", "/payments", "/payments?tab=cash", "/payments?tab=history",
    "/students", `/students/${await id("auth_user", { role: "STUDENT" })}`, "/announcements", "/settings", "/storage", "/storage?check=1",
  ];
  for (const path of paths) {
    await page.goto(`/admin${path}`);
    await expect(page.locator("html")).toHaveAttribute("lang", "si");
    const text = await page.locator("body").innerText();
    expect(SENTENCES.filter((s) => text.includes(s)), path).toEqual([]);
    expect(await page.title(), path).toMatch(/^[\u0D80-\u0DFF]/);
  }
  await context.close();
});

test("the teacher switches, and form messages follow", async ({ browser }) => {
  const context = await browser.newContext({ storageState: "e2e/.auth/teacher.json" });
  const page = await context.newPage();
  await page.goto("/admin/batches");
  await page.getByRole("button", { name: "Switch the language to Sinhala" }).click();
  await expect(page.getByRole("heading", { name: adminSi.Batches })).toBeVisible();
  await page.getByRole("button", { name: adminSi["Create batch"] }).click();
  await expect(page.getByText("කණ්ඩායමට නමක් දෙන්න")).toBeVisible();
  await context.close();
});

test("a ready-made reason picked in Sinhala reaches each student in their language", async ({ browser }) => {
  const student = await browser.newContext({ storageState: "e2e/.auth/student.json" });
  await student.addCookies([{ name: "lms_lang", value: "en", url: test.info().project.use.baseURL! }]);
  const mine = await student.newPage();
  await mine.goto("/dashboard/payments");
  await mine.getByLabel("Batch").selectOption({ label: BATCH.title });
  await mine.getByLabel("Month", { exact: true }).selectOption({ index: 3 });
  await mine.locator('input[type="file"]').setInputFiles("e2e/fixtures/page.jpg");
  await expect(mine.locator('input[name="slipKey"]')).not.toHaveValue("", { timeout: 30_000 });
  await mine.getByRole("button", { name: "Send slip for approval" }).click();
  await expect(mine.getByText("Slip sent.")).toBeVisible();

  const teacher = await browser.newContext({ storageState: "e2e/.auth/teacher.json" });
  await inSinhala(teacher);
  const admin = await teacher.newPage();
  await admin.goto("/admin/payments");
  await admin.getByRole("button", { name: adminSi.Reject, exact: true }).first().click();
  await admin.getByRole("button", { name: adminSi["Slip is not readable"] }).click();
  await admin.getByRole("button", { name: adminSi["Reject slip"] }).click();
  await expect(admin.getByText(adminSi["Slip rejected."])).toBeVisible();

  await mine.reload();
  await expect(mine.getByText("Slip is not readable").first()).toBeVisible();
  await inSinhala(student);
  await mine.reload();
  await expect(mine.getByText(adminSi["Slip is not readable"]).first()).toBeVisible();
  await Promise.all([student.close(), teacher.close()]);
});
