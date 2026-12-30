import { expect, test, type APIRequestContext } from "@playwright/test";
import { ObjectId } from "mongodb";
import { db, PASSWORD, STUDENT, userId } from "./helpers";

// Notifications to the student app and the five-minute job (plan 0001 D-46).
test.describe.configure({ mode: "serial" });

const OTHER = "0770000404";
const PHONE = "ExponentPushToken[e2e-phone-one]";
const SECOND = "ExponentPushToken[e2e-phone-two]";
const MONTH = "2032-01";
const MIN = 60_000;
let mine = "";
let other = "";
let student = new ObjectId();
let batchId = new ObjectId();

const call = async (request: APIRequestContext, method: "POST" | "DELETE", path: string, token: string, data: unknown = {}) =>
  (await request.fetch(`/api/v1/${path}`, { method, data, headers: token ? { Authorization: `Bearer ${token}` } : {} })).status();
const signIn = async (request: APIRequestContext, identifier: string, password: string) =>
  (await (await request.post("/api/v1/auth/sign-in", { data: { identifier, password } })).json()).data.token as string;
const insert = async (name: string, doc: Record<string, unknown>) => (await (await db()).collection(name).insertOne({ createdAt: new Date(), updatedAt: new Date(), ...doc })).insertedId;
type Sent = { to: string; title: string; body: string; path: string };
const sent = async (title: string) => (await db()).collection("push_outbox").find<Sent>({ title }, { projection: { _id: 0, at: 0 } }).toArray();
const devices = async () => (await (await db()).collection("devices").find().toArray()).map((d) => [d.token, String(d.studentId), d.lang]);
const job = async (request: APIRequestContext, secret = "e2e-jobs-secret") => {
  const res = await request.post("/api/jobs/notices", { headers: { Authorization: `Bearer ${secret}` } });
  return res.ok() ? await res.json() : res.status();
};
const sheet = (doc: Record<string, unknown>) =>
  insert("exams", { type: "SHEET", visibility: "PAID", batchId, month: MONTH, instructions: "", durationMinutes: 30, totalMarks: 1, isPublished: true, questions: [], sheetSections: [], sheet: [{ kind: "SINGLE", optionCount: 4, marks: 1, correct: [0], modelAnswer: "" }], ...doc });

test.beforeAll(async ({ request }) => {
  [mine, other] = await Promise.all([signIn(request, STUDENT.mobile, PASSWORD), signIn(request, OTHER, "Another-Pass-2026")]);
  student = new ObjectId(await userId(STUDENT.mobile));
  batchId = await insert("batches", { title: "E2E push batch", description: "", examYear: "2032", monthlyFee: 1500, isActive: true });
  await insert("student_cards", { studentId: student, batchId, month: MONTH, status: "ACTIVE" });
});

test("a phone is saved for one student at a time", async ({ request }) => {
  expect(await call(request, "POST", "devices", "", { token: PHONE })).toBe(401);
  expect(await call(request, "POST", "devices", mine, { token: "not a token" })).toBe(400);
  expect(await call(request, "POST", "devices", other, { token: PHONE })).toBe(200);
  expect(await call(request, "POST", "devices", mine, { token: PHONE, lang: "si" })).toBe(200);
  // The earlier student can't switch it off any more.
  expect(await call(request, "DELETE", "devices", other, { token: PHONE })).toBe(200);
  expect(await devices()).toEqual([[PHONE, String(student), "si"]]);
});

test("the teacher's approval, refusal and announcement reach the phone", async ({ request, browser }) => {
  await call(request, "POST", "devices", mine, { token: PHONE });
  await call(request, "POST", "devices", other, { token: SECOND });
  const slip = (month: string) => insert("payments", { studentId: student, batchId, month, amount: 1500, method: "BANK_SLIP", status: "PENDING", slipR2Key: `slips/${student}/x.jpg` });
  await slip("2032-02");
  const teacher = await browser.newContext({ storageState: "e2e/.auth/teacher.json" });
  const admin = await teacher.newPage();
  await admin.goto("/admin/payments");
  await admin.getByRole("button", { name: "Approve" }).first().click();
  await expect.poll(() => sent("Your classes are open")).toEqual([{ to: PHONE, title: "Your classes are open", body: "E2E push batch, February 2032: payment received.", path: "/classes" }]);

  await admin.goto("/admin/announcements");
  await admin.getByLabel("Title").fill("Seminar on Friday");
  await admin.getByLabel("Message").fill("Main hall,\n4 pm.");
  await admin.getByRole("button", { name: "Post announcement" }).click();
  await expect.poll(async () => (await sent("Seminar on Friday")).map((m) => [m.to, m.body]).sort()).toEqual([[PHONE, "Main hall, 4 pm."], [SECOND, "Main hall, 4 pm."]]);
  await teacher.close();
});

test("the job needs its secret, and announces each opening and result once", async ({ request }) => {
  expect(await job(request, "wrong")).toBe(401);
  // Papers from the other tests are announced first; they don't count here.
  await job(request);
  await (await db()).collection("push_outbox").deleteMany({});
  const now = Date.now();
  const at = (min: number) => new Date(now + min * MIN);
  const opens = await sheet({ title: "Opens now", opensAt: at(-2), closesAt: at(60) });
  await sheet({ title: "Opens later", opensAt: at(30), closesAt: at(60) });
  await sheet({ title: "A draft", opensAt: at(-2), closesAt: at(60), isPublished: false });
  const closed = await sheet({ title: "Closed now", opensAt: at(-600), closesAt: at(-5) });
  await insert("submissions", { examId: closed, studentId: student, status: "GRADED", score: 1, totalMarks: 1, sheetAnswers: [], submittedAt: at(-20), startedAt: at(-30), deadlineAt: at(-5) });

  // Two at once, as when a slow run meets the next one.
  const runs = await Promise.all([job(request), job(request)]);
  expect(runs.map((r) => [r.opened, r.results]).reduce((a, b) => [a[0] + b[0], a[1] + b[1]])).toEqual([1, 1]);
  expect(await job(request)).toEqual({ ok: true, opened: 0, results: 0, removed: 0 });
  expect(await sent("A paper is open now")).toEqual([{ to: PHONE, title: "A paper is open now", body: "Opens now", path: `/exam/${opens}` }]);
  expect(await sent("Results are out")).toEqual([{ to: PHONE, title: "Results are out", body: "Closed now", path: `/exam/${closed}` }]);

  // A paper moved to another time is announced again.
  await (await db()).collection("exams").updateOne({ _id: opens }, { $set: { opensAt: at(-1) } });
  expect(await job(request)).toMatchObject({ opened: 1 });
});

test("a phone that lost the app, or whose student logged out, is forgotten", async ({ request }) => {
  const gone = "ExponentPushToken[e2e-gone-phone]";
  await call(request, "POST", "devices", mine, { token: gone });
  const opens = await sheet({ title: "One more", opensAt: new Date(Date.now() - MIN), closesAt: new Date(Date.now() + 60 * MIN) });
  await job(request);
  expect((await devices()).map(([token]) => token)).toEqual([PHONE, SECOND]);

  expect(await call(request, "POST", "auth/sign-out", mine)).toBe(200);
  expect((await devices()).map(([token]) => token)).toEqual([SECOND]);

  // A session ended in another way (a new password): found out at the next notice.
  await (await db()).collection("auth_session").deleteMany({ userId: new ObjectId(await userId(OTHER)) });
  await (await db()).collection("exams").updateOne({ _id: opens }, { $set: { visibility: "PUBLIC", opensAt: new Date(Date.now() - 2 * MIN) } });
  const before = await (await db()).collection("push_outbox").countDocuments();
  await job(request);
  expect(await devices()).toEqual([]);
  expect(await (await db()).collection("push_outbox").countDocuments()).toBe(before);
});
