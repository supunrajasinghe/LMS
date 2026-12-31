import { expect, test } from "@playwright/test";

// Sinhala boxes in Settings (plan 0001 D-51).
test("the teacher's Sinhala text shows on the Sinhala home page, English where it is empty", async ({ browser }) => {
  const teacher = await (await browser.newContext({ storageState: "e2e/.auth/teacher.json" })).newPage();
  await teacher.goto("/admin/settings");
  await teacher.getByLabel("Tagline (සිංහල)").fill("පරීක්ෂණ වැකිය");
  await teacher.getByLabel("Name (සිංහල)").fill("පරීක්ෂණ ගුරුතුමිය");
  await teacher.getByLabel("Point 2 (සිංහල)").fill("");
  await teacher.getByLabel("Row 1 day (සිංහල)").fill("සිකුරාදා");
  // Removing a point takes its Sinhala with it.
  await teacher.getByRole("button", { name: "Remove point 1" }).click();
  await expect(teacher.getByLabel("Point 1 (සිංහල)")).toHaveValue("");
  await teacher.getByRole("button", { name: "Save settings" }).click();
  await expect(teacher.getByText("Saved. The home page shows the new details now.")).toBeVisible();
  await teacher.reload();
  await expect(teacher.getByLabel("Tagline (සිංහල)")).toHaveValue("පරීක්ෂණ වැකිය");

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/");
  await expect(visitor.getByText("Saturday")).toBeVisible();
  await expect(visitor.getByText("පරීක්ෂණ වැකිය")).toHaveCount(0);
  await visitor.getByRole("button", { name: "Switch the language to Sinhala" }).click();
  await expect(visitor.getByRole("contentinfo")).toContainText("පරීක්ෂණ වැකිය");
  await expect(visitor.getByText("පරීක්ෂණ ගුරුතුමිය", { exact: true })).toBeVisible();
  await expect(visitor.getByText("සිකුරාදා")).toBeVisible();
  await expect(visitor.getByText("Weekly MCQ papers with explanations")).toBeVisible();
});

test("the teacher's photo from Settings shows on the home page and beside the login, until it is removed", async ({ browser }) => {
  const teacher = await (await browser.newContext({ storageState: "e2e/.auth/teacher.json" })).newPage();
  const visitor = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();
  const save = async () => {
    await teacher.getByRole("button", { name: "Save settings" }).click();
    await expect(teacher.getByText("Saved. The home page shows the new details now.")).toBeVisible();
  };
  const photo = visitor.getByRole("img", { name: "Mrs. Madhushi Abesekara" });

  await teacher.goto("/admin/settings");
  const uploaded = teacher.waitForResponse((r) => r.request().method() !== "GET" && r.url().includes("upload") && r.ok());
  await teacher.locator('input[type="file"]').first().setInputFiles("e2e/fixtures/page.jpg");
  await uploaded;
  await expect(async () => {
    await save();
    await visitor.goto("/");
    await expect(photo).toBeVisible({ timeout: 2000 });
  }).toPass();
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await visitor.goto("/login");
  await expect(photo).toBeVisible();

  await teacher.reload();
  await teacher.getByRole("button", { name: "Remove photo" }).click();
  await save();
  await visitor.goto("/");
  await expect(visitor.getByText("Mrs. Madhushi Abesekara", { exact: true })).toBeVisible();
  await expect(photo).toHaveCount(0);
});
