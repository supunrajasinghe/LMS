import { expect, test } from "@playwright/test";
import { BATCH } from "./helpers";

test.use({ storageState: "e2e/.auth/student.json" });

test("an announcement to the batch reaches the student, in either language", async ({ page, browser }) => {
  const teacher = await browser.newContext({ storageState: "e2e/.auth/teacher.json" });
  const admin = await teacher.newPage();
  await admin.goto("/admin/announcements");
  await admin.getByLabel("Title").fill("No class this Saturday");
  await admin.getByLabel("Message").fill("The hall is closed. Lesson online on Sunday at 2 pm.");
  await admin.getByLabel("Who sees it").selectOption({ label: BATCH.title });
  await admin.getByRole("button", { name: "Post announcement" }).click();
  await expect(admin.getByText("No class this Saturday").last()).toBeVisible();
  await teacher.close();

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Announcements" })).toBeVisible();
  await expect(page.getByText("No class this Saturday")).toBeVisible();

  await page.getByRole("button", { name: "Switch the language to Sinhala" }).click();
  await expect(page.getByRole("heading", { name: "නිවේදන" })).toBeVisible();
  // The teacher's words stay as written.
  await expect(page.getByText("No class this Saturday")).toBeVisible();
  await page.getByRole("button", { name: "Switch the language to English" }).click();
  await expect(page.getByRole("heading", { name: "Announcements" })).toBeVisible();
});
