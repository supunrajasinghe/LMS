import "server-only";
/**
 * The rules of sign-in, sign-up and password reset, shared by the website's
 * forms (actions.ts, reset-actions.ts) and the student app's API
 * (/api/v1/auth). Results are plain data: the callers decide where to go next.
 */
import { APIError } from "better-auth/api";
import { ObjectId } from "mongodb";
import { after } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/mongo";
import { SmsLimitError } from "@/lib/sms";
import { consumeVerified, issueCode, OtpError, verifyCode } from "@/lib/sms/otp";
import { auth } from "./auth";
import { toLang, type Lang } from "@/lib/i18n";
import { DISTRICTS, examYearOptions, formatMobile, normalizeSriLankaMobile, placeholderEmailFor } from "./fields";
import { clearLoginLimit, countLogin, LoginLimitError, networkOf } from "./login-limit";

export type Fail = { ok: false; error?: string; fieldErrors?: Record<string, string>; limited?: boolean };
/** `token`: the signed session token the app sends as `Authorization: Bearer`. */
export type SignedIn = { ok: true; role: string | null | undefined; token: string; user: { id: string; lang: Lang | null } };

function firstErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

function apiMessage(error: unknown, fallback: string): string {
  if (error instanceof APIError) {
    const code = (error.body as { code?: string } | undefined)?.code ?? "";
    if (code.includes("INVALID") && code.includes("PASSWORD")) {
      return "That login and password don't match.";
    }
    if (code === "USER_ALREADY_EXISTS" || code.includes("ALREADY_EXISTS")) {
      return "An account with this email already exists. Try logging in.";
    }
    if (error.status === "TOO_MANY_REQUESTS") return "Too many attempts. Wait a minute and try again.";
    return error.message || fallback;
  }
  console.error("[auth] action failed:", error);
  return fallback;
}

const signedIn = (headers: Headers, user: { id: string }): SignedIn => ({
  ok: true,
  role: (user as { role?: string }).role,
  token: headers.get("set-auth-token") ?? "",
  user: { id: user.id, lang: (user as { lang?: string | null }).lang ? toLang((user as { lang?: string | null }).lang) : null },
});

/* ---------- sign in ---------- */

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your email or mobile number").max(200),
  password: z.string().min(1, "Enter your password").max(200, "Password is too long"),
});

const NO_MATCH = "That login and password don't match.";

export async function signIn(input: { identifier: unknown; password: unknown }, headers: Headers): Promise<SignedIn | Fail> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstErrors(parsed.error) };
  const { identifier, password } = parsed.data;

  let email = identifier.toLowerCase();
  let known = true;
  if (!identifier.includes("@")) {
    const phone = normalizeSriLankaMobile(identifier);
    if (!phone) return { ok: false, fieldErrors: { identifier: "Enter a valid email or Sri Lankan mobile (07X XXX XXXX)" } };
    const user = await getDb().collection<{ email: string }>("auth_user").findOne({ phoneNumber: phone }, { projection: { email: 1 } });
    known = Boolean(user);
    email = user?.email ?? phone;
  }
  try {
    // One count per account, whether the student types the mobile or the email.
    const succeeded = await countLogin(email, networkOf(headers));
    if (!known) return { ok: false, error: NO_MATCH };
    const res = await auth.api.signInEmail({ body: { email, password }, headers, returnHeaders: true });
    await succeeded();
    return signedIn(res.headers, res.response.user);
  } catch (error) {
    if (error instanceof LoginLimitError) return { ok: false, error: error.message, limited: true };
    return { ok: false, error: apiMessage(error, "Could not log you in. Please try again.") };
  }
}

/* ---------- sign up (D-26) ---------- */

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80, "Name is too long"),
  mobile: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const phone = normalizeSriLankaMobile(v);
      if (!phone) {
        ctx.addIssue({ code: "custom", message: "Enter a valid Sri Lankan mobile (07X XXX XXXX)" });
        return z.NEVER;
      }
      return phone;
    }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email or leave it empty"),
  password: z.string().min(8, "Use at least 8 characters").max(128, "Password is too long"),
  school: z.string().trim().min(2, "Enter your school").max(120, "School name is too long"),
  district: z.enum(DISTRICTS, { message: "Choose your district" }),
  examYear: z.string().refine((v) => examYearOptions().includes(v), "Choose your A/L exam year"),
});

type RegisterData = z.infer<typeof registerSchema>;

export const REGISTER_KEYS = ["name", "mobile", "email", "password", "school", "district", "examYear"] as const;
export type RegisterInput = Partial<Record<(typeof REGISTER_KEYS)[number], unknown>>;

function parseRegister(input: RegisterInput) {
  return registerSchema.safeParse(Object.fromEntries(REGISTER_KEYS.map((k) => [k, String(input[k] ?? "")])));
}

/** Field errors when the mobile or email already belong to an account. */
async function takenErrors(data: RegisterData): Promise<Record<string, string> | null> {
  const users = getDb().collection("auth_user");
  if (await users.findOne({ phoneNumber: data.mobile }, { projection: { _id: 1 } })) {
    return { mobile: "This mobile number already has an account. Log in instead." };
  }
  if (data.email && (await users.findOne({ email: data.email }, { projection: { _id: 1 } }))) {
    return { email: "This email already has an account. Log in instead." };
  }
  return null;
}

function smsFailure(error: unknown): string {
  if (error instanceof OtpError || error instanceof SmsLimitError) return error.message;
  console.error("[auth] SMS failed:", error);
  return "We couldn't send the SMS just now. Please try again in a minute.";
}

/** `step`: the form to show next. `sentTo`: where the code went, e.g. "077 123 4567". */
export type SignUpFail = Fail & { step: "details" | "code"; sentTo?: string };

/** Step 1: check the details, then text a code to the mobile. */
export async function startSignUp(input: RegisterInput): Promise<{ ok: true; sentTo: string } | SignUpFail> {
  const parsed = parseRegister(input);
  if (!parsed.success) return { ok: false, step: "details", fieldErrors: firstErrors(parsed.error) };
  const taken = await takenErrors(parsed.data);
  if (taken) return { ok: false, step: "details", fieldErrors: taken };
  const sentTo = formatMobile(parsed.data.mobile);
  try {
    await issueCode(parsed.data.mobile, "signup");
  } catch (error) {
    if (error instanceof OtpError) return { ok: false, step: "code", sentTo, error: error.message };
    return { ok: false, step: "details", error: smsFailure(error) };
  }
  return { ok: true, sentTo };
}

/** Sends the sign-up code again (from the code step). */
export async function resendSignUpCode(mobile: string): Promise<{ ok: true } | Fail> {
  const phone = normalizeSriLankaMobile(mobile);
  if (!phone) return { ok: false, error: "Enter a valid Sri Lankan mobile." };
  if (await getDb().collection("auth_user").findOne({ phoneNumber: phone }, { projection: { _id: 1 } })) {
    return { ok: false, error: "This mobile number already has an account. Log in instead." };
  }
  try {
    await issueCode(phone, "signup");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: smsFailure(error) };
  }
}

/** Step 2: check the code, then create the account (the user.create hook consumes the code). */
export async function completeSignUp(input: RegisterInput, code: string, headers: Headers): Promise<SignedIn | SignUpFail> {
  const parsed = parseRegister(input);
  if (!parsed.success) return { ok: false, step: "details", fieldErrors: firstErrors(parsed.error) };
  const data = parsed.data;
  try {
    await verifyCode(data.mobile, "signup", code);
  } catch (error) {
    if (error instanceof OtpError) return { ok: false, step: "code", sentTo: formatMobile(data.mobile), fieldErrors: { code: error.message } };
    throw error;
  }
  try {
    const res = await auth.api.signUpEmail({
      body: {
        name: data.name,
        email: data.email || placeholderEmailFor(data.mobile),
        password: data.password,
        phoneNumber: data.mobile,
        school: data.school,
        district: data.district,
        examYear: data.examYear,
      },
      headers,
      returnHeaders: true,
    });
    return signedIn(res.headers, res.response.user);
  } catch (error) {
    const message = apiMessage(error, "Could not create your account. Please try again.");
    if (message.includes("email already exists")) {
      return { ok: false, step: "details", fieldErrors: { email: "This email already has an account. Log in instead." } };
    }
    return { ok: false, step: "details", error: message };
  }
}

/* ---------- password reset by SMS (D-27) ---------- */

type UserDoc = { _id: ObjectId; phoneNumber?: string; email: string };

async function findAccount(identifier: string): Promise<UserDoc | null> {
  const users = getDb().collection<UserDoc>("auth_user");
  const projection = { phoneNumber: 1, email: 1 };
  const id = identifier.trim();
  if (id.includes("@")) return users.findOne({ email: id.toLowerCase() }, { projection });
  const phone = normalizeSriLankaMobile(id);
  return phone ? users.findOne({ phoneNumber: phone }, { projection }) : null;
}

/** Always succeeds for a well-formed login: the reply never says whether an account exists. */
export async function startReset(identifier: string): Promise<{ ok: true } | Fail> {
  if (!identifier.includes("@") && !normalizeSriLankaMobile(identifier)) {
    return { ok: false, fieldErrors: { identifier: "Enter your mobile (07X XXX XXXX) or email" } };
  }
  const user = await findAccount(identifier);
  if (user?.phoneNumber) {
    const phone = user.phoneNumber;
    // Sent after the response, and failures only logged: a known account must
    // look exactly like an unknown one (same reply, same timing, same errors).
    after(async () => {
      try {
        await issueCode(phone, "reset");
      } catch (error) {
        if (error instanceof OtpError || error instanceof SmsLimitError) console.warn("[reset] code not sent:", error.message);
        else console.error("[reset] SMS failed:", error);
      }
    });
  }
  return { ok: true };
}

const WRONG_CODE = "That code didn’t work. Check the SMS, or ask for a new code.";

const completeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
  password: z.string().min(8, "Use at least 8 characters").max(128, "Password is too long"),
});

export async function completeReset(input: { identifier: string; code: unknown; password: unknown }): Promise<{ ok: true } | Fail> {
  const parsed = completeSchema.safeParse({ code: input.code, password: input.password });
  if (!parsed.success) return { ok: false, fieldErrors: firstErrors(parsed.error) };
  // One answer for every failure, so it never tells whether the account exists.
  const wrong: Fail = { ok: false, fieldErrors: { code: WRONG_CODE } };
  const user = await findAccount(input.identifier);
  if (!user?.phoneNumber) return wrong;
  try {
    await verifyCode(user.phoneNumber, "reset", parsed.data.code);
  } catch (error) {
    if (error instanceof OtpError) return wrong;
    throw error;
  }
  if (!(await consumeVerified(user.phoneNumber, "reset"))) return wrong;

  const ctx = await auth.$context;
  const userId = String(user._id);
  await ctx.internalAdapter.updatePassword(userId, await ctx.password.hash(parsed.data.password));
  // Anyone signed in with the old password is signed out.
  await ctx.internalAdapter.deleteUserSessions(userId);
  // Receiving the code proves the number is theirs.
  await getDb().collection("auth_user").updateOne({ _id: user._id, phoneVerifiedAt: null }, { $set: { phoneVerifiedAt: new Date() } });
  await clearLoginLimit(user.email);
  return { ok: true };
}
