import { expect, test as setup } from "@playwright/test";
import { BATCH, db, e164, login, register, STUDENT, TEACHER } from "./helpers";

/**
 * Accounts and a batch for the flows: a teacher (registered like anyone,
 * then made ADMIN, as `npm run auth:set-role` does), the teacher's batch, and
 * a student. Each signed-in state is saved for the specs.
 */
setup("teacher signs up, becomes admin and creates a batch", async ({ page }) => {
  await register(page, TEACHER, "Staff");
  await (await db()).collection("auth_user").updateOne({ phoneNumber: e164(TEACHER.mobile) }, { $set: { role: "ADMIN" } });

  await page.context().clearCookies();
  await login(page, TEACHER.mobile);
  await page.waitForURL("**/admin");

  await page.goto("/admin/batches");
  await page.getByLabel("Batch name").fill(BATCH.title);
  await page.getByLabel("A/L year").fill(String(new Date().getFullYear() + 2));
  await page.getByLabel("Monthly fee (Rs)").fill(String(BATCH.fee));
  await page.getByRole("button", { name: "Create batch" }).click();
  await expect(page.getByText(BATCH.title).first()).toBeVisible();

  await page.context().storageState({ path: "e2e/.auth/teacher.json" });
});

setup("student signs up with the SMS code", async ({ page }) => {
  await register(page, STUDENT);
  await expect(page.getByText(/STU-\d{4}-\d{3}/)).toBeVisible();
  await page.context().storageState({ path: "e2e/.auth/student.json" });
});
