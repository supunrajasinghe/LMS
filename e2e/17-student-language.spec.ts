import { expect, test } from "@playwright/test";
import { db, e164, login, PASSWORD, STUDENT } from "./helpers";

// Tab titles, page language, messages and the language on the account (plan 0001 D-52).
test.use({ storageState: "e2e/.auth/student.json" });

const users = async () => (await db()).collection("auth_user");
const saved = async () => (await (await users()).findOne({ phoneNumber: e164(STUDENT.mobile) }))?.lang;

test("the student's language is on the page, in the tab and on the account", async ({ page }) => {
  await page.goto("/dashboard/exams");
  await expect(page).toHaveTitle(/^Exams ·/);
  await page.getByRole("button", { name: "Switch the language to Sinhala" }).click();
  await expect(page).toHaveTitle(/^විභාග ·/);
  await expect(page.locator("html")).toHaveAttribute("lang", "si");
  await expect.poll(saved).toBe("si");
  const html = await (await page.request.get("/dashboard/payments")).text();
  expect(html).toContain('<html lang="si"');
});

test("a new device takes the account's language; a device with its own keeps it", async ({ browser }) => {
  await (await users()).updateOne({ phoneNumber: e164(STUDENT.mobile) }, { $set: { lang: "si" } });
  const fresh = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await fresh.newPage();
  await login(page, STUDENT.mobile);
  await page.waitForURL("**/dashboard");
  await expect(page).toHaveTitle(/^මුල් පිටුව ·/);

  const own = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  await own.addCookies([{ name: "lms_lang", value: "en", url: test.info().project.use.baseURL! }]);
  const other = await own.newPage();
  await login(other, STUDENT.mobile);
  await other.waitForURL("**/dashboard");
  await expect(other).toHaveTitle(/^Home ·/);
  expect(await saved()).toBe("si");
});

test("the teacher area stays English after the public pages were read in Sinhala", async ({ browser }) => {
  const teacher = await browser.newContext({ storageState: "e2e/.auth/teacher.json" });
  await teacher.addCookies([{ name: "lms_lang", value: "si", url: test.info().project.use.baseURL! }]);
  const page = await teacher.newPage();
  await page.goto("/admin");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
});

test("the app reads and sets it", async ({ request }) => {
  const { data } = await (await request.post("/api/v1/auth/sign-in", { data: { identifier: STUDENT.mobile, password: PASSWORD } })).json();
  const headers = { Authorization: `Bearer ${data.token}` };
  expect((await request.post("/api/v1/me/lang", { headers, data: { lang: "ta" } })).status()).toBe(400);
  expect((await request.post("/api/v1/me/lang", { data: { lang: "en" } })).status()).toBe(401);
  expect((await request.post("/api/v1/me/lang", { headers, data: { lang: "en" } })).status()).toBe(200);
  expect((await (await request.get("/api/v1/me", { headers })).json()).data.lang).toBe("en");
});
