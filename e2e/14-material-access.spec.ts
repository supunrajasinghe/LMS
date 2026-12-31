import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { ObjectId } from "mongodb";
import { currentMonth, db, PASSWORD, STUDENT, userId } from "./helpers";

// "Who can open this?" for tutes and lessons (plan 0001 D-49).
test.describe.configure({ mode: "serial" });
test.use({ storageState: "e2e/.auth/teacher.json" });

const [THEORY, REVISION] = ["E2E 2034 Theory", "E2E 2034 Revision"];
const TUTE = "E2E shared tute";
const LESSON = "E2E chosen lesson";
const month = currentMonth();
const pdf = { name: "tute.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") };
const insert = async (name: string, doc: Record<string, unknown>) => (await (await db()).collection(name).insertOne({ createdAt: new Date(), updatedAt: new Date(), ...doc })).insertedId;
const stored = async (title: string) => (await (await db()).collection("materials").findOne({ title }))!;
let token = "";
let theory = new ObjectId();
let revision = new ObjectId();
let student = new ObjectId();

const get = async (request: APIRequestContext, path: string) => {
  const res = await request.get(`/api/v1/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  return { status: res.status(), data: (await res.json()).data };
};
const titles = (list: { title: string }[]) => list.map((m) => m.title);
const row = (page: Page, title: string) => page.getByRole("listitem").filter({ hasText: title });
const edit = async (page: Page, title: string) => {
  await page.goto("/admin/materials");
  await page.getByRole("link", { name: `Edit ${title}` }).click();
  await page.waitForURL(/materials\/[a-f0-9]{24}$/);
};
const save = async (page: Page) => {
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.waitForURL("**/admin/materials");
};

test.beforeAll(async ({ request }) => {
  token = (await (await request.post("/api/v1/auth/sign-in", { data: { identifier: STUDENT.mobile, password: PASSWORD } })).json()).data.token;
  student = new ObjectId(await userId(STUDENT.mobile));
  theory = await insert("batches", { title: THEORY, description: "", examYear: "2034", monthlyFee: 1500, isActive: true });
  revision = await insert("batches", { title: REVISION, description: "", examYear: "2034", monthlyFee: 1000, isActive: true });
});

test("one tute for two batches: a card in either opens it", async ({ page, request }) => {
  await page.goto("/admin/materials/new");
  await page.getByLabel("Title").fill(TUTE);
  await page.locator('input[type="file"]').setInputFiles(pdf);
  await expect(page.getByText("tute.pdf")).toBeVisible();
  await expect(page.locator('input[name="r2Key"]')).toHaveValue(/^materials\//);
  await page.getByRole("button", { name: "Save material" }).click();
  await expect(page.getByText("Choose at least one batch")).toBeVisible();
  // The refused save kept the title and the file.
  await page.getByRole("checkbox", { name: THEORY }).click();
  await page.getByRole("checkbox", { name: REVISION }).click();
  await page.getByRole("button", { name: "Save material" }).click();
  await expect(page.getByText(`"${TUTE}" added.`)).toBeVisible();
  // Ready for the next upload to the same batches.
  await expect(page.getByLabel("Title")).toHaveValue("");
  await expect(page.getByRole("checkbox", { name: REVISION })).toBeChecked();
  await page.goto("/admin/materials");
  await expect(row(page, TUTE)).toContainText(`${THEORY} and ${REVISION}`);

  const id = String((await stored(TUTE))._id);
  for (const b of [theory, revision]) expect((await get(request, `classes/${b}/${month}`)).data).toMatchObject({ locked: true, items: 1 });
  expect((await get(request, `files/material/${id}`)).status).toBe(403);

  await insert("student_cards", { studentId: student, batchId: revision, month, status: "ACTIVE" });
  expect(titles((await get(request, `classes/${revision}/${month}`)).data.files)).toEqual([TUTE]);
  expect((await get(request, `files/material/${id}`)).status).toBe(200);
  expect((await get(request, `classes/${theory}/${month}`)).data.locked).toBe(true);
  const months = (await get(request, "classes")).data.find((b: { id: string }) => b.id === String(revision)).months;
  expect(months).toContainEqual({ month, status: "ACTIVE", items: 1 });
});

test("a tute uploaded before, for one batch, can be shared later", async ({ page, request }) => {
  await insert("materials", { title: "E2E old tute", description: "", type: "TUTE", visibility: "PAID", batchId: theory, month, r2Key: "materials/e2e/old.pdf", fileName: "old.pdf", isPublished: true });
  expect(titles((await get(request, `classes/${revision}/${month}`)).data.files)).toEqual([TUTE]);
  await edit(page, "E2E old tute");
  await expect(page.getByRole("checkbox", { name: THEORY })).toBeChecked();
  // The file can't go to the free page: it is in the private bucket.
  await expect(page.getByRole("button", { name: "Everyone (free)" })).toHaveCount(0);
  await page.getByRole("checkbox", { name: REVISION }).click();
  await save(page);
  expect(titles((await get(request, `classes/${revision}/${month}`)).data.files).sort()).toEqual(["E2E old tute", TUTE]);
  expect(await stored("E2E old tute")).toMatchObject({ r2Key: "materials/e2e/old.pdf", batchId: theory, batchIds: [theory, revision] });
});

test("a tute and a lesson for chosen students are theirs only", async ({ page, request, browser }) => {
  const other = await insert("auth_user", { name: "Chosen Nimali", email: "chosen-nimali@example.test", role: "STUDENT", studentCode: "STU-2034-900", phoneNumber: "+94770000910", school: "Visakha" });
  await edit(page, TUTE);
  await page.getByRole("button", { name: "Chosen students" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Choose at least one student")).toBeVisible();
  await page.getByLabel("Find students").fill("STU-2034-9");
  await page.getByRole("checkbox", { name: "Chosen Nimali" }).click();
  await save(page);
  await expect(row(page, TUTE)).toContainText("1 chosen student");
  const tute = await stored(TUTE);
  expect(tute.studentIds).toEqual([other]);
  expect(["batchId", "batchIds", "month"].filter((k) => k in tute)).toEqual([]);

  // Not this student's: gone from the month, not in "For you", and its link doesn't open.
  expect(titles((await get(request, `classes/${revision}/${month}`)).data.files)).toEqual(["E2E old tute"]);
  expect((await get(request, "given")).data).toEqual({ lessons: [], files: [] });
  expect((await get(request, `files/material/${tute._id}`)).status).toBe(404);

  await edit(page, TUTE);
  await page.getByLabel("Find students").fill(STUDENT.mobile);
  await page.getByRole("checkbox", { name: STUDENT.name }).click();
  await save(page);
  await page.goto("/admin/materials/new");
  await page.getByRole("button", { name: "Chosen students" }).click();
  await page.getByLabel("Find students").fill(STUDENT.mobile);
  await page.getByRole("checkbox", { name: STUDENT.name }).click();
  await page.getByLabel("Type").selectOption("VIDEO");
  await page.getByLabel("Title").fill(LESSON);
  await page.getByLabel("YouTube link").fill("https://youtu.be/aqz-KE-bpKQ");
  await page.getByRole("button", { name: "Save material" }).click();
  await expect(page.getByText(`"${LESSON}" added.`)).toBeVisible();
  await expect(page.getByText("1 student chosen")).toBeVisible();

  // No card needed.
  await (await db()).collection("student_cards").deleteMany({ batchId: revision });
  expect((await get(request, "given")).data).toMatchObject({ lessons: [{ title: LESSON }], files: [{ title: TUTE, hasFile: true }] });
  expect((await get(request, `files/material/${tute._id}`)).status).toBe(200);
  const mine = await browser.newContext({ storageState: "e2e/.auth/student.json" });
  const tab = await mine.newPage();
  await tab.goto("/dashboard/classes");
  await expect(tab.getByRole("heading", { name: "For you" })).toBeVisible();
  await expect(row(tab, TUTE).getByRole("link", { name: "Open" })).toHaveAttribute("href", `/api/files/material/${tute._id}`);
  await expect(tab.getByTitle(LESSON)).toBeVisible();

  // Taken off the list: closed again.
  await edit(page, TUTE);
  await page.getByRole("button", { name: `Remove ${STUDENT.name}` }).click();
  await save(page);
  expect((await get(request, `files/material/${tute._id}`)).status).toBe(404);
  await tab.reload();
  await expect(tab.getByTitle(LESSON)).toBeVisible();
  await expect(tab.getByText(TUTE)).toHaveCount(0);
  await mine.close();

  // Hidden and given items never reach the free page.
  expect(JSON.stringify((await get(request, "materials?q=E2E")).data)).not.toContain("E2E");
});

test("a free file stays free; its name can change", async ({ page }) => {
  await insert("materials", { title: "E2E free notes", description: "", type: "TUTE", visibility: "PUBLIC", r2Key: "materials/e2e/free-notes.pdf", fileName: "free-notes.pdf", isPublished: true });
  await edit(page, "E2E free notes");
  await expect(page.getByText("Free for everyone, on the home page.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Batches" })).toHaveCount(0);
  await page.getByLabel("Title").fill("E2E free notes, new name");
  await save(page);
  expect(await stored("E2E free notes, new name")).toMatchObject({ visibility: "PUBLIC", r2Key: "materials/e2e/free-notes.pdf" });
});
