import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { ObjectId } from "mongodb";
import { currentMonth, db, PASSWORD, STUDENT, userId } from "./helpers";

// "Who can open this paper?": several batches, or chosen students (plan 0001 D-48).
test.describe.configure({ mode: "serial" });
test.use({ storageState: "e2e/.auth/teacher.json" });

const TITLE = "E2E Access paper";
const PHONE = "ExponentPushToken[e2e-access]";
const [THEORY, REVISION] = ["E2E 2033 Theory", "E2E 2033 Revision"];
const MIN = 60_000;
const at = (min: number) => new Date(Date.now() + min * MIN + 5.5 * 3600_000).toISOString().slice(0, 16);
const insert = async (name: string, doc: Record<string, unknown>) => (await (await db()).collection(name).insertOne({ createdAt: new Date(), updatedAt: new Date(), ...doc })).insertedId;
let token = "";
let id = "";
let revision = new ObjectId();
let student = new ObjectId();

const get = async (request: APIRequestContext, path: string) => {
  const res = await request.get(`/api/v1/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  return { status: res.status(), data: (await res.json()).data };
};
const row = async (request: APIRequestContext) => (await get(request, "exams")).data.find((e: { id: string }) => e.id === id);
/** The student's phone hears "A paper is open now" for this paper. */
const told = async (request: APIRequestContext) => {
  const d = await db();
  await d.collection("push_outbox").deleteMany({});
  await d.collection("exams").updateOne({ _id: new ObjectId(id) }, { $set: { opensAt: new Date(Date.now() - MIN) } });
  expect((await request.post("/api/jobs/notices", { headers: { Authorization: "Bearer e2e-jobs-secret" } })).ok()).toBe(true);
  return d.collection("push_outbox").countDocuments({ to: PHONE, body: TITLE });
};
const save = async (page: Page, button = "Save changes") => {
  await page.getByRole("button", { name: button }).click();
  await page.waitForURL("**/admin/exams");
};
const paperRow = (page: Page) => page.getByRole("listitem").filter({ hasText: TITLE });

test.beforeAll(async ({ request }) => {
  token = (await (await request.post("/api/v1/auth/sign-in", { data: { identifier: STUDENT.mobile, password: PASSWORD } })).json()).data.token;
  await request.post("/api/v1/devices", { headers: { Authorization: `Bearer ${token}` }, data: { token: PHONE } });
  student = new ObjectId(await userId(STUDENT.mobile));
  await insert("batches", { title: THEORY, description: "", examYear: "2033", monthlyFee: 1500, isActive: true });
  revision = await insert("batches", { title: REVISION, description: "", examYear: "2033", monthlyFee: 1000, isActive: true });
  await insert("auth_user", { name: "Chosen Kamala", email: "chosen-kamala@example.test", role: "STUDENT", studentCode: "STU-2033-900", phoneNumber: "+94770000909", school: "Visakha" });
});

test("one paper for two batches: a card in either opens it", async ({ page, request }) => {
  await page.goto("/admin/exams/new?type=SHEET");
  await page.getByLabel("Paper name").fill(TITLE);
  await page.getByLabel("Opens").fill(at(-5));
  await page.getByLabel("Closes").fill(at(120));
  await page.getByText("Published — students").click();
  await page.getByLabel("Number of questions").fill("2");
  await page.getByRole("button", { name: "Create answer sheet" }).click();
  await expect(page.getByText("Choose at least one batch")).toBeVisible();
  await page.getByRole("checkbox", { name: THEORY }).click();
  await page.getByRole("checkbox", { name: REVISION }).click();
  await save(page, "Create answer sheet");
  await expect(paperRow(page)).toContainText(`${THEORY} and ${REVISION}`);
  id = String((await (await db()).collection("exams").findOne({ title: TITLE }))!._id);

  // Not in either batch: not listed, and locked.
  expect(await row(request)).toBeUndefined();
  expect((await get(request, `exams/${id}`)).data.state).toBe("LOCKED");
  expect(await told(request)).toBe(0);

  // In one of them, but this month isn't paid: the card to buy is for the student's own batch.
  const card = await insert("student_cards", { studentId: student, batchId: revision, month: "2033-01", status: "ACTIVE" });
  expect(await row(request)).toMatchObject({ state: "LOCKED", batchTitle: REVISION });
  expect((await get(request, `exams/${id}`)).data.pay).toEqual({ batchId: String(revision), month: currentMonth() });

  await (await db()).collection("student_cards").updateOne({ _id: card }, { $set: { month: currentMonth() } });
  expect(await row(request)).toMatchObject({ state: "TO_DO", batchTitle: REVISION, forYou: false });
  expect((await get(request, `exams/${id}`)).data.state).toBe("NOT_STARTED");
  expect((await get(request, `classes/${revision}/${currentMonth()}`)).data.exams.map((e: { title: string }) => e.title)).toEqual([TITLE]);
  expect(await told(request)).toBe(1);
});

test("a paper for chosen students is invisible to everyone else", async ({ page, request, browser }) => {
  await page.goto(`/admin/exams/${id}`);
  await expect(page.getByRole("checkbox", { name: THEORY })).toBeChecked();
  await page.getByRole("button", { name: "Chosen students" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Choose at least one student")).toBeVisible();
  await page.getByLabel("Find students").fill("STU-2033-9");
  await page.getByRole("checkbox", { name: "Chosen Kamala" }).click();
  await expect(page.getByText("1 student chosen")).toBeVisible();
  await save(page);
  await expect(paperRow(page)).toContainText("1 chosen student");

  // Even with an active card, and even with the link.
  expect(await row(request)).toBeUndefined();
  expect((await get(request, `exams/${id}`)).status).toBe(404);
  expect((await request.post(`/api/v1/exams/${id}/start`, { headers: { Authorization: `Bearer ${token}` } })).status()).toBe(404);
  expect(await told(request)).toBe(0);
  const mine = await browser.newContext({ storageState: "e2e/.auth/student.json" });
  const tab = await mine.newPage();
  await tab.goto(`/dashboard/exams/${id}`);
  await expect(tab.getByText(TITLE)).toHaveCount(0);

  // Added by mobile number: the search stays open, both are kept.
  await page.goto(`/admin/exams/${id}`);
  await page.getByLabel("Find students").fill(STUDENT.mobile);
  await page.getByRole("checkbox", { name: STUDENT.name }).click();
  await expect(page.getByText("2 students chosen")).toBeVisible();
  await save(page);
  await (await db()).collection("student_cards").deleteMany({ batchId: revision });
  expect(await row(request)).toMatchObject({ state: "TO_DO", forYou: true, batchTitle: null, month: null });
  expect(await told(request)).toBe(1);

  await tab.goto("/dashboard/exams");
  await expect(tab.getByRole("link", { name: TITLE })).toContainText("For you");
  await tab.getByRole("link", { name: TITLE }).click();
  await expect(tab.getByText("Your teacher gave you this paper")).toBeVisible();
  tab.once("dialog", (d) => d.accept());
  await tab.getByRole("button", { name: "Start exam" }).click();
  await expect(tab.getByRole("radio", { name: "Question 1, option 1" })).toBeVisible();

  // Taken off the list after starting: the student keeps the paper.
  await page.goto(`/admin/exams/${id}`);
  await expect(page.getByText("A student who already started this paper keeps it")).toBeVisible();
  await page.getByRole("button", { name: `Remove ${STUDENT.name}` }).click();
  await save(page);
  expect(await row(request)).toMatchObject({ state: "IN_PROGRESS" });
  expect((await get(request, `exams/${id}`)).data.state).toBe("IN_PROGRESS");
  await mine.close();
});

test("back to all students clears the list", async ({ page }) => {
  await page.goto(`/admin/exams/${id}`);
  await page.getByRole("button", { name: "All students (free)" }).click();
  await save(page);
  const exam = await (await db()).collection("exams").findOne({ _id: new ObjectId(id) });
  expect(exam).toMatchObject({ visibility: "PUBLIC" });
  expect(["studentIds", "batchId", "batchIds", "month"].filter((k) => k in exam!)).toEqual([]);
});
