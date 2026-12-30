import { expect, test } from "@playwright/test";

// The install page (plan 0001 D-47). STUDENT_APP_* are set in playwright.config.ts.
test("a visitor finds the app and how to install it", async ({ page, request }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Student app" }).click();
  await expect(page.getByRole("heading", { name: /student app$/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Download for Android" })).toHaveAttribute("href", "https://files.example.test/polilab-1.2.0.apk");
  await expect(page.getByText("Free · Version 1.2.0")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "allow your browser to install apps" })).toBeVisible();
  await page.setViewportSize({ width: 1200, height: 900 });
  await expect(page.getByRole("img", { name: "QR code of this page" })).toBeVisible();

  const config = await (await request.get("/api/v1/config")).json();
  expect(config.data).toMatchObject({ minAppVersion: "1.0.0", latestAppVersion: "1.2.0" });
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/app</loc>");
});
