import { expect, test, type APIRequestContext } from "@playwright/test";
import { db, e164, latestCode, login, outboxMark, PASSWORD, STUDENT, TEACHER, userId } from "./helpers";
import { ObjectId } from "mongodb";

test.describe.configure({ mode: "serial" });

const NEW = { name: "App Student", mobile: "0770000404", email: "", password: PASSWORD, school: "Visakha Vidyalaya", district: "Colombo", examYear: String(new Date().getFullYear() + 1) };
const LIMITED = "Too many wrong passwords. Wait 15 minutes, or set a new password.";

const post = async (request: APIRequestContext, path: string, data: unknown = {}, token?: string) => {
  const res = await request.post(`/api/v1/${path}`, { data, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return { status: res.status(), ...(await res.json()) };
};
const me = async (request: APIRequestContext, token?: string) => {
  const res = await request.get("/api/v1/me", { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return { status: res.status(), ...(await res.json()) };
};
const signIn = (request: APIRequestContext, identifier: string, password = PASSWORD) => post(request, "auth/sign-in", { identifier, password });
const sessions = async (mobile: string) => (await db()).collection("auth_session").countDocuments({ userId: new ObjectId(await userId(mobile)) });

test("a student signs up in two steps and gets a token that works", async ({ request }) => {
  const config = await (await request.get("/api/v1/config")).json();
  expect(config.data).toMatchObject({ minAppVersion: "1.0.0" });

  const bad = await post(request, "auth/sign-up/start", { ...NEW, mobile: "123", district: "Paris" });
  expect(bad.status).toBe(422);
  expect(Object.keys(bad.error.fields).sort()).toEqual(["district", "mobile"]);

  const mark = await outboxMark();
  expect(await post(request, "auth/sign-up/start", NEW)).toMatchObject({ status: 200, data: { sentTo: "077 000 0404" } });
  const code = await latestCode(NEW.mobile, mark);
  const wrong = await post(request, "auth/sign-up/complete", { ...NEW, code: code === "000000" ? "111111" : "000000" });
  expect(wrong).toMatchObject({ status: 422, error: { step: "code", fields: { code: "That code is not right. 4 tries left." } } });

  // A sign-up request can't choose its own role.
  const done = await post(request, "auth/sign-up/complete", { ...NEW, code, role: "ADMIN", studentCode: "STU-1" });
  expect(done.status).toBe(200);
  expect(await me(request, done.data.token)).toMatchObject({ status: 200, data: { name: "App Student", mobile: "077 000 0404", email: null, school: "Visakha Vidyalaya", studentCode: expect.stringMatching(/^STU-\d{4}-\d{3}$/) } });
  const user = await (await db()).collection("auth_user").findOne({ phoneNumber: e164(NEW.mobile) });
  expect(user!.role).toBe("STUDENT");
});

test("only the app's token opens the API", async ({ browser, request }) => {
  expect((await me(request)).status).toBe(401);
  const { data } = await signIn(request, STUDENT.mobile);
  expect((await me(request, data.token)).status).toBe(200);
  // The session id without its signature, and a changed signature, are refused.
  expect((await me(request, data.token.split(".")[0])).status).toBe(401);
  expect((await me(request, `${data.token.split(".")[0]}.AAAA`)).status).toBe(401);
  // A signed-in browser's cookie is not enough.
  const web = await browser.newContext({ storageState: "e2e/.auth/student.json" });
  expect((await me(web.request)).status).toBe(401);
  await web.close();
  // Uploads use the website's route with the same token.
  const upload = await request.post("/api/uploads", { data: { intent: "slip", contentType: "image/jpeg", fileName: "a.jpg", size: 1000 }, headers: { Authorization: `Bearer ${data.token}` } });
  expect(upload.status()).toBe(200);

  expect((await post(request, "auth/sign-out", {}, data.token)).status).toBe(200);
  expect((await me(request, data.token)).status).toBe(401);
});

test("a teacher is sent to the website and no session is left", async ({ request }) => {
  const before = await sessions(TEACHER.mobile);
  expect(await signIn(request, TEACHER.mobile)).toMatchObject({ status: 403, error: { message: "This app is for students. Teachers use the website." } });
  expect(await sessions(TEACHER.mobile)).toBe(before);
});

test("wrong passwords are limited on the app and the website, until a reset", async ({ page, request }) => {
  const old = (await signIn(request, NEW.mobile)).data.token;
  // Sent together: the count can't be outrun.
  const tries = await Promise.all(Array.from({ length: 14 }, () => signIn(request, NEW.mobile, "wrong-password")));
  expect(tries.filter((t) => t.status === 422)).toHaveLength(10);
  expect(tries.filter((t) => t.status === 429)).toHaveLength(4);
  expect(await signIn(request, NEW.mobile)).toMatchObject({ status: 429, error: { code: "TOO_MANY", message: LIMITED } });
  await login(page, NEW.mobile);
  await expect(page.locator("form [role=alert]")).toHaveText(LIMITED);
  // Better Auth's own endpoint would not be counted, so it is off.
  const direct = await request.post("/api/auth/sign-in/email", { data: { email: "a@b.lk", password: "x" }, headers: { origin: "http://localhost:4510" } });
  expect(direct.status()).toBe(404);
  // Another student on the same network still gets in.
  expect((await signIn(request, STUDENT.mobile)).status).toBe(200);

  const mark = await outboxMark();
  expect((await post(request, "auth/reset/start", { identifier: NEW.mobile })).status).toBe(200);
  expect((await post(request, "auth/reset/start", { identifier: "0779999999" })).status).toBe(200);
  const code = await latestCode(NEW.mobile, mark);
  expect((await post(request, "auth/reset/complete", { identifier: NEW.mobile, code, password: "Another-Pass-2026" })).status).toBe(200);
  expect((await me(request, old)).status).toBe(401);
  expect((await signIn(request, NEW.mobile, "Another-Pass-2026")).status).toBe(200);
});

test("broken requests get a plain error", async ({ request }) => {
  const res = await request.post("/api/v1/auth/sign-in", { data: "not json", headers: { "Content-Type": "application/json" } });
  expect(res.status()).toBe(400);
  expect((await res.json()).error.code).toBe("BAD_REQUEST");
  expect((await post(request, "auth/sign-in", { identifier: { $ne: "" }, password: ["x"] })).status).toBe(422);
  expect((await post(request, "auth/sign-in", { identifier: "x".repeat(70_000) })).status).toBe(413);
});
