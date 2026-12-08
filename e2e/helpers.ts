import { expect, type Page } from "@playwright/test";
import { MongoClient, ObjectId, type Db } from "mongodb";
import { E2E_MONGODB_URI } from "../playwright.config";

/** Test accounts made fresh each run (the e2e database is emptied first). */
export const PASSWORD = "E2e-Pass-2026";
export const TEACHER = { name: "E2E Teacher", mobile: "0770000101" };
export const STUDENT = { name: "Sahan Fernando", mobile: "0770000202" };
export const BATCH = { title: "E2E Political Science Theory", fee: 2000 };

let client: MongoClient | null = null;

/** The e2e database, for reading SMS codes and seeding what has no quick UI. */
export async function db(): Promise<Db> {
  client ??= await MongoClient.connect(E2E_MONGODB_URI);
  return client.db();
}

export function e164(mobile: string): string {
  return `+94${mobile.slice(1)}`;
}

type OutboxDoc = { _id: ObjectId; to: string; text: string; at: Date };

/** The newest outbox message so far: codes sent after this mark are the ones to use. */
export async function outboxMark(): Promise<ObjectId> {
  const last = await (await db()).collection<OutboxDoc>("sms_outbox").findOne({}, { sort: { _id: -1 } });
  return last?._id ?? new ObjectId("000000000000000000000000");
}

/** The 6-digit code the console SMS provider sent to a number after `mark`. */
export async function latestCode(mobile: string, mark: ObjectId): Promise<string> {
  const outbox = (await db()).collection<OutboxDoc>("sms_outbox");
  let code: string | undefined;
  await expect
    .poll(
      async () => {
        const m = await outbox.findOne({ to: e164(mobile), _id: { $gt: mark } }, { sort: { _id: -1 } });
        code = m ? /\b(\d{6})\b/.exec(m.text)?.[1] : undefined;
        return code;
      },
      { message: `an SMS code for ${mobile}`, timeout: 15_000 },
    )
    .toBeTruthy();
  return code!;
}

/** "YYYY-MM" in Colombo, as the app computes it. */
export function currentMonth(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit" }).format(now).slice(0, 7);
}

/** Both register steps: the details, then the code from the SMS. */
export async function register(page: Page, who: { name: string; mobile: string }, school = "Ananda College") {
  await page.goto("/register");
  await page.getByLabel("Full name").fill(who.name);
  await page.getByLabel("Mobile number").fill(who.mobile);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("School").fill(school);
  await page.getByLabel("District").selectOption("Colombo");
  await page.getByLabel("A/L exam year").selectOption({ index: 2 });
  const mark = await outboxMark();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("We sent a 6-digit code to")).toBeVisible();
  await page.getByLabel("Code from the SMS").fill(await latestCode(who.mobile, mark));
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/dashboard");
}

export async function login(page: Page, mobile: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email or mobile number").fill(mobile);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

export async function userId(mobile: string): Promise<string> {
  const user = await (await db()).collection("auth_user").findOne({ phoneNumber: e164(mobile) });
  if (!user) throw new Error(`no user for ${mobile}`);
  return String(user._id);
}
