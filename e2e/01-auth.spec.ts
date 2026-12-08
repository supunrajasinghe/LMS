import { expect, test } from "@playwright/test";
import { latestCode, login, outboxMark, PASSWORD, register, STUDENT } from "./helpers";

test("a wrong password is refused with one plain message", async ({ page }) => {
  await login(page, STUDENT.mobile, "not-the-password");
  await expect(page.locator("form [role=alert]")).toHaveText("That login and password don't match.");
  await expect(page).toHaveURL(/\/login/);
});

test("the sign-in page switches to Sinhala, server messages too", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Switch the language to Sinhala" }).click();
  await expect(page.getByRole("heading", { name: "නැවත සාදරයෙන් පිළිගනිමු" })).toBeVisible();

  await page.getByLabel("ඊමේල් හෝ ජංගම අංකය").fill(STUDENT.mobile);
  await page.getByLabel("මුරපදය", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "ඇතුළු වන්න" }).click();
  await expect(page.locator("form [role=alert]")).toHaveText("ඇතුළු වීමේ විස්තර සහ මුරපදය නොගැළපේ.");

  await page.getByRole("button", { name: "Switch the language to English" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("a forgotten password is reset with an SMS code", async ({ page }) => {
  const who = { name: "Reset Student", mobile: "0770000303" };
  await register(page, who);
  await page.context().clearCookies();

  await page.goto("/forgot-password");
  await page.getByLabel("Mobile number or email").fill(who.mobile);
  const mark = await outboxMark();
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("Code from the SMS").fill(await latestCode(who.mobile, mark));
  await page.getByLabel("New password").fill("Another-Pass-2026");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page.getByText("Your password was changed.")).toBeVisible();

  await login(page, who.mobile, PASSWORD);
  await expect(page.locator("form [role=alert]")).toBeVisible();
  await login(page, who.mobile, "Another-Pass-2026");
  await page.waitForURL("**/dashboard");
});
