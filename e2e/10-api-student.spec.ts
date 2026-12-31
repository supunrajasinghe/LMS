import { readFileSync } from "node:fs";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { ObjectId } from "mongodb";
import { db, PASSWORD, STUDENT, userId } from "./helpers";

// The student app's API: what each student may see and do (plan 0001 D-45).
test.describe.configure({ mode: "serial" });

const HOUR = 3600_000;
const OTHER = "0770000404";
const SECRET = "SECRET-ANSWER";
const photo = readFileSync("e2e/fixtures/page.jpg");
let mine = "";
let other = "";
let batchId = new ObjectId();
/** Far enough ahead that no other test pays for it. */
const PAID = "2031-05";
const LOCKED = "2031-06";

async function call(request: APIRequestContext, method: "GET" | "POST" | "PUT", path: string, token = mine, data?: unknown) {
  const res = await request.fetch(`/api/v1/${path}`, { method, data, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return { status: res.status(), ...(await res.json()) };
}
const insert = async (name: string, doc: Record<string, unknown>) => {
  const now = new Date();
  return (await (await db()).collection(name).insertOne({ createdAt: now, updatedAt: now, ...doc })).insertedId;
};
const exam = (doc: Record<string, unknown>) =>
  insert("exams", { type: "MCQ", visibility: "PUBLIC", instructions: "", durationMinutes: 30, totalMarks: 3, isPublished: true, questions: QUESTIONS, sheet: [], ...doc });
const QUESTIONS = [
  { questionText: "Capital?", options: ["Kandy", "Colombo"], kind: "SINGLE", correctOptionIndex: 1, marks: 1, explanation: SECRET },
  { questionText: "Explain", options: [], kind: "WRITTEN", marks: 2, explanation: SECRET },
];

/** Uploads through the website's route with the app's token. */
async function upload(request: APIRequestContext, intent: string, token = mine) {
  const signed = await (await request.post("/api/uploads", { data: { intent, contentType: "image/jpeg", fileName: "a.jpg", size: photo.length }, headers: { Authorization: `Bearer ${token}` } })).json();
  expect((await request.fetch(signed.url, { method: signed.method, data: photo, headers: signed.headers })).ok()).toBe(true);
  return signed.key as string;
}

test.beforeAll(async ({ request }) => {
  const signIn = async (identifier: string, password: string) => (await call(request, "POST", "auth/sign-in", "", { identifier, password })).data.token as string;
  [mine, other] = await Promise.all([signIn(STUDENT.mobile, PASSWORD), signIn(OTHER, "Another-Pass-2026")]);
  batchId = await insert("batches", { title: "E2E API batch", description: "", examYear: "2031", monthlyFee: 1500, isActive: true });
  await insert("student_cards", { studentId: new ObjectId(await userId(STUDENT.mobile)), batchId, month: PAID, status: "ACTIVE" });
});

test("every student route needs the token", async ({ request }) => {
  const id = String(new ObjectId());
  for (const [method, path] of [
    ["GET", "home"], ["GET", "classes"], ["GET", "given"], ["GET", `classes/${id}/${PAID}`], ["GET", "exams"], ["GET", `exams/${id}`], ["GET", "payments"], ["GET", `files/exam/${id}`],
    ["POST", `exams/${id}/start`], ["PUT", `exams/${id}/answers/0`], ["POST", `exams/${id}/submit`], ["POST", `exams/${id}/essay`], ["POST", "payments/slips"],
  ] as const) {
    expect([path, await call(request, method, path, "", method === "GET" ? undefined : {}).then((r) => [r.status, r.error?.code])], path).toEqual([path, [401, "SIGNED_OUT"]]);
  }
});

test("a month opens only with an active card, and so do its files", async ({ request }) => {
  const file = { type: "TUTE", visibility: "PAID", batchId, isPublished: true, description: "", r2Key: "materials/e2e/tute.pdf", fileName: "tute.pdf" };
  const open = await insert("materials", { ...file, title: "Open tute", month: PAID });
  const shut = await insert("materials", { ...file, title: "Shut tute", month: LOCKED });
  await insert("materials", { ...file, title: "Lesson one", type: "VIDEO", month: PAID, r2Key: undefined, videoUrl: "https://youtu.be/aqz-KE-bpKQ" });
  await insert("materials", { ...file, title: "Draft tute", month: PAID, isPublished: false });

  const paid = await call(request, "GET", `classes/${batchId}/${PAID}`);
  expect(paid.data).toMatchObject({ locked: false, batchTitle: "E2E API batch", lessons: [{ title: "Lesson one" }], files: [{ title: "Open tute", hasFile: true }] });
  const locked = await call(request, "GET", `classes/${batchId}/${LOCKED}`);
  expect(locked.data).toEqual({ locked: true, items: 1, waiting: false, payable: false, batchTitle: "E2E API batch", month: LOCKED });
  expect(JSON.stringify((await call(request, "GET", `classes/${batchId}/${PAID}`, other)).data)).not.toContain("tute");

  expect(await call(request, "GET", `files/material/${open}`)).toMatchObject({ status: 200, data: { type: "pdf", fileName: "tute.pdf" } });
  expect((await call(request, "GET", `files/material/${shut}`)).status).toBe(403);
  expect((await call(request, "GET", `files/material/${open}`, other)).status).toBe(403);
  expect((await call(request, "GET", `files/material/${open}`, "")).status).toBe(401);
  expect((await call(request, "GET", `files/secrets/${open}`)).status).toBe(404);

  const classes = await call(request, "GET", "classes");
  expect(classes.data.find((b: { id: string }) => b.id === String(batchId))).toMatchObject({ mine: true, monthlyFee: 1500, months: expect.arrayContaining([{ month: PAID, status: "ACTIVE", items: 2 }]) });
});

test("free materials open without signing in", async ({ request }) => {
  const id = await insert("materials", { title: "API free paper", type: "PAST_PAPER", visibility: "PUBLIC", year: "2019", isPublished: true, description: "", r2Key: "materials/e2e/free.pdf" });
  const found = await call(request, "GET", "materials?q=api%20free&type=PAST_PAPER&year=2019", "");
  expect(found.data.items).toEqual([expect.objectContaining({ title: "API free paper", hasFile: true })]);
  expect(found.data.years).toContain("2019");
  expect((await call(request, "GET", `files/material/${id}`, "")).data.url).toContain("free.pdf");
});

test("a paper never holds its answers before the results", async ({ request }) => {
  const id = await exam({ title: "API MCQ" });
  const before = await call(request, "GET", `exams/${id}`);
  expect(before.data).toMatchObject({ state: "NOT_STARTED", questionCount: 2, totalMarks: 3, minutes: 30 });
  expect(before.data.questions).toBeUndefined();
  expect((await call(request, "PUT", `exams/${id}/answers/0`, mine, { selected: [1], text: "" })).status).toBe(409);

  const started = await call(request, "POST", `exams/${id}/start`, mine, {});
  expect(started.data).toMatchObject({ state: "IN_PROGRESS", questions: [{ text: "Capital?", options: ["Kandy", "Colombo"] }, { text: "Explain", options: [] }] });
  expect(JSON.stringify(started)).not.toMatch(/SECRET|correct|explanation/);
  // Starting again keeps the same clock.
  expect((await call(request, "POST", `exams/${id}/start`, mine, {})).data.deadline).toBe(started.data.deadline);

  expect((await call(request, "PUT", `exams/${id}/answers/0`, mine, { selected: [5], text: "" })).status).toBe(422);
  expect((await call(request, "PUT", `exams/${id}/answers/0`, mine, { selected: [1], text: "" })).status).toBe(200);
  expect((await call(request, "PUT", `exams/${id}/answers/1`, mine, { selected: [], text: "Because $score" })).status).toBe(200);
  expect((await call(request, "GET", `exams/${id}`)).data.answers).toEqual([{ questionIndex: 0, selected: [1], text: "" }, { questionIndex: 1, selected: [], text: "Because $score" }]);
  expect((await call(request, "GET", `exams/${id}`, other)).data.state).toBe("NOT_STARTED");

  const done = await call(request, "POST", `exams/${id}/submit`, mine, {});
  expect(done.data).toMatchObject({ state: "RESULTS", score: 1, complete: false, questions: [{ correct: [1], explanation: SECRET, line: { state: "RIGHT", marks: 1 } }, { line: { state: "TO_MARK" } }] });
  expect(await call(request, "PUT", `exams/${id}/answers/0`, mine, { selected: [0], text: "" })).toMatchObject({ status: 409, error: { code: "TIME_UP" } });
  expect((await call(request, "POST", `exams/${id}/submit`, mine, {})).data.score).toBe(1);
});

test("a sheet hides its key until the paper closes, and locked papers show nothing", async ({ request }) => {
  const sheet = [{ kind: "SINGLE", optionCount: 4, marks: 1, correct: [2], modelAnswer: "" }];
  const id = await exam({ title: "API sheet", type: "SHEET", questions: [], sheet, totalMarks: 1, opensAt: new Date(Date.now() - HOUR), closesAt: new Date(Date.now() + HOUR) });
  await call(request, "POST", `exams/${id}/start`, mine, {});
  await call(request, "PUT", `exams/${id}/answers/0`, mine, { selected: [2], text: "" });
  const sent = await call(request, "POST", `exams/${id}/submit`, mine, {});
  expect(sent.data).toMatchObject({ state: "SENT", answered: 1, released: false });
  expect(JSON.stringify(sent)).not.toContain("correct");
  const row = (await call(request, "GET", "exams")).data.find((e: { id: string }) => e.id === String(id));
  expect(row).toMatchObject({ state: "SENT", score: null, percent: null });

  const paid = await exam({ title: "API paid", visibility: "PAID", batchId, month: PAID, instructions: "Bring a pen" });
  expect((await call(request, "GET", `exams/${paid}`)).data.state).toBe("NOT_STARTED");
  const locked = await call(request, "GET", `exams/${paid}`, other);
  expect(locked.data).toMatchObject({ state: "LOCKED", pay: null, instructions: "" });
  expect(await call(request, "POST", `exams/${paid}/start`, other, {})).toMatchObject({ status: 403, error: { code: "FORBIDDEN" } });
  const draft = await exam({ title: "API draft", isPublished: false });
  expect((await call(request, "GET", `exams/${draft}`)).status).toBe(404);
});

test("essay pages arrive in order and only their owner can open them", async ({ request }) => {
  const id = await exam({ title: "API essay", type: "ESSAY", questions: [], paperR2Key: "exams/e2e/paper.pdf", totalMarks: 50 });
  const pages = [await upload(request, "answer"), await upload(request, "answer")];
  const theirs = await upload(request, "answer", other);
  expect(await call(request, "POST", `exams/${id}/essay`, mine, { pages: [theirs] })).toMatchObject({ status: 422, error: { message: "That upload does not belong to you." } });
  expect((await call(request, "POST", `exams/${id}/essay`, mine, { pages: [] })).status).toBe(422);
  const sent = await call(request, "POST", `exams/${id}/essay`, mine, { pages });
  expect(sent.data).toMatchObject({ state: "ESSAY", sent: { pages, marked: null } });
  const swapped = [pages[1], pages[0]];
  const again = await call(request, "POST", `exams/${id}/essay`, mine, { pages: swapped });
  expect(again.data.sent.pages).toEqual(swapped);

  const file = `files/submission/${again.data.sent.submissionId}?kind=answer&n=1`;
  expect((await call(request, "GET", file)).data).toMatchObject({ type: "image" });
  expect((await call(request, "GET", file, other)).status).toBe(403);
  expect((await call(request, "GET", `files/submission/${again.data.sent.submissionId}?kind=answer&n=7`)).status).toBe(404);
});

test("a slip waits for the teacher, once", async ({ request }) => {
  const { data } = await call(request, "GET", "payments", other);
  expect(data).toMatchObject({ bank: { accountNumber: expect.any(String) }, studentCode: expect.stringMatching(/^STU-/) });
  expect(data.months).toHaveLength(4);
  const slipKey = await upload(request, "slip", other);
  const body = { batchId: String(batchId), month: data.months[1], count: 2, slipKey };
  expect(await call(request, "POST", "payments/slips", other, { ...body, month: "2001-01", slipKey: "" })).toMatchObject({ status: 422, error: { fields: { month: "Choose a month", slipKey: "Upload a photo of the slip" } } });
  expect((await call(request, "POST", "payments/slips", mine, body)).error.fields.slipKey).toBe("That upload does not belong to you.");
  expect((await call(request, "POST", "payments/slips", other, body)).data.message).toContain("Slip sent for 2 months");
  expect((await call(request, "POST", "payments/slips", other, body)).error.message).toContain("already waiting for approval");
  const after = (await call(request, "GET", "payments", other)).data;
  expect(after.history).toHaveLength(2);
  expect(after.history[0]).toMatchObject({ status: "PENDING", amount: 1500, hasSlip: true });
  expect((await call(request, "GET", `files/slip/${after.history[0].id}`, other)).data.type).toBe("image");
  expect((await call(request, "GET", `files/slip/${after.history[0].id}`)).status).toBe(403);
  expect((await call(request, "GET", `classes/${batchId}/${data.months[1]}`, other)).data).toMatchObject({ locked: true, waiting: true });
  // Not left in the teacher's queue for later runs of other tests.
  await (await db()).collection("payments").deleteMany({ batchId });
});

test("home gathers what matters now", async ({ request }) => {
  const { data } = await call(request, "GET", "home");
  expect(data).toMatchObject({ name: STUDENT.name, studentCode: expect.stringMatching(/^STU-/), stats: { toDo: expect.any(Number) } });
  expect(data.toDo.every((e: { state: string }) => ["IN_PROGRESS", "TO_DO", "NOT_OPEN"].includes(e.state))).toBe(true);
});
