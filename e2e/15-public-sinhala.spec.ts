import { expect, test } from "@playwright/test";
import { db } from "./helpers";

// The public pages in Sinhala (plan 0001 D-50).
test("a visitor reads the public pages in Sinhala, and the choice carries on to sign-in", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Free learning materials" })).toBeVisible();
  await page.getByRole("button", { name: "Switch the language to Sinhala" }).click();
  await expect(page.getByRole("heading", { name: "නොමිලේ පාඩම් ද්‍රව්‍ය" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("උසස් පෙළ");

  await page.getByRole("link", { name: "සියල්ල බලන්න" }).click();
  await expect(page).toHaveURL(/\/materials$/);
  await expect(page).toHaveTitle(/^නොමිලේ පාඩම් ද්‍රව්‍ය/);
  await page.getByRole("link", { name: "පසුගිය ප්‍රශ්න පත්‍ර", exact: true }).click();
  await expect(page).toHaveURL(/type=PAST_PAPER/);

  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "ස්ථාපනය කරන ආකාරය" })).toBeVisible();

  const missing = await page.goto("/no-such-page");
  expect(missing?.status()).toBe(404);
  await page.getByRole("link", { name: "මුල් පිටුවට" }).click();

  await page.getByRole("banner").getByRole("link", { name: "ඇතුළු වන්න" }).click();
  await expect(page.getByRole("heading", { name: "නැවත සාදරයෙන් පිළිගනිමු" })).toBeVisible();
});

test("a free paper is found by its name, and the search can be cleared", async ({ page }) => {
  await (await db()).collection("materials").insertOne({ createdAt: new Date(), updatedAt: new Date(), title: "E2E Constitution notes", description: "", type: "TUTE", visibility: "PUBLIC", year: "2021", r2Key: "materials/e2e/constitution.pdf", fileName: "constitution.pdf", isPublished: true });
  await page.goto("/materials");
  await page.getByRole("searchbox", { name: "Search by title or topic" }).fill("e2e constitution");
  await page.getByRole("button", { name: "Search" }).click();
  // The whole card opens the file.
  await expect(page.getByRole("link", { name: /E2E Constitution notes.*Notes & tutes · 2021.*Download/ })).toHaveAttribute("href", /constitution\.pdf/);

  await page.getByRole("searchbox").fill("no such paper");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("Nothing matches your search")).toBeVisible();
  await page.getByRole("link", { name: "Clear", exact: true }).click();
  await expect(page).toHaveURL(/\/materials$/);
  await expect(page.getByText("E2E Constitution notes")).toBeVisible();
});

test("public pages fit a small phone in both languages", async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const lang of ["en", "si"]) {
    await context.addCookies([{ name: "lms_lang", value: lang, url: test.info().project.use.baseURL! }]);
    for (const path of ["/", "/materials", "/app", "/login", "/register", "/forgot-password"]) {
      await page.goto(path);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(extra, `${lang} ${path} scrolls sideways`).toBeLessThanOrEqual(0);
    }
  }
});
