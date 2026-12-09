import { expect, test } from "@playwright/test";

test.use({ storageState: "e2e/.auth/student.json", colorScheme: "light" });

test("dark mode follows the device until the student picks, then sticks", async ({ page }) => {
  const html = page.locator("html");

  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/dashboard");
  await expect(html).toHaveClass(/\bdark\b/);

  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(html).not.toHaveClass(/\bdark\b/);
  await page.reload();
  // The choice beats the device setting, and is set before paint by the head script.
  await expect(html).not.toHaveClass(/\bdark\b/);

  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.goto("/");
  await expect(html).toHaveClass(/\bdark\b/);
});
