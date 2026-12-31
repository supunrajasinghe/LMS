import { expect, test } from "@playwright/test";
import { BATCH, currentMonth } from "./helpers";

test.use({ storageState: "e2e/.auth/student.json" });

test("a bank slip, once the teacher approves it, unlocks the month", async ({ page, browser }) => {
  // Student: send a slip for this month.
  await page.goto("/dashboard/payments");
  await page.getByLabel("Batch").selectOption({ label: BATCH.title });
  await page.getByLabel("Month", { exact: true }).selectOption(currentMonth());
  await expect(page.getByText(`Class fee: Rs ${BATCH.fee.toLocaleString("en-LK")}`)).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles("e2e/fixtures/page.jpg");
  await expect(page.locator('input[name="slipKey"]')).not.toHaveValue("", { timeout: 30_000 });
  await page.getByRole("button", { name: "Send slip for approval" }).click();
  await expect(page.getByText("Slip sent.")).toBeVisible();
  await expect(page.getByText("Waiting for approval").first()).toBeVisible();

  // Teacher: approve it from the queue.
  const teacher = await browser.newContext({ storageState: "e2e/.auth/teacher.json" });
  const admin = await teacher.newPage();
  await admin.goto("/admin/payments");
  await expect(admin.getByText(BATCH.title)).toBeVisible();
  // The slip opens over the page, with the amount to look for and the same button.
  await admin.getByRole("button", { name: /Bank slip from/ }).click();
  await expect(admin.getByRole("dialog").getByText(`The slip should show Rs ${BATCH.fee.toLocaleString("en-US")}.`)).toBeVisible();
  await admin.getByRole("dialog").getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await teacher.close();

  // Student: the month is open now.
  await page.goto("/dashboard/classes");
  await page.locator(`a[href$="/${currentMonth()}"]`).first().click();
  await expect(page.getByText("Your card is active.")).toBeVisible();
});

test("the teacher can download this month's payments as CSV", async ({ browser }) => {
  const teacher = await browser.newContext({ storageState: "e2e/.auth/teacher.json" });
  const res = await teacher.request.get(`/api/admin/payments/export?month=${currentMonth()}`);
  expect(res.status()).toBe(200);
  const csv = (await res.body()).toString("utf8");
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("Sahan Fernando");
  expect(csv).toContain(BATCH.title);
  await teacher.close();
});
