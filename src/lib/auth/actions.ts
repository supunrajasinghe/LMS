"use server";
/**
 * Sign-up and sign-in run as server actions so the server normalizes the
 * mobile, picks email vs mobile sign-in, and redirects by role.
 */
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/lib/db/mongo";
import { issueCode, OtpError, verifyCode } from "@/lib/sms/otp";
import { SmsLimitError } from "@/lib/sms";
import { auth } from "./auth";
import {
  DISTRICTS,
  examYearOptions,
  formatMobile,
  homeFor,
  normalizeSriLankaMobile,
  placeholderEmailFor,
} from "./fields";

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

/** Only same-site relative paths; anything else falls back to the role home. */
function safeNext(next: unknown): string | null {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//")) return null;
  return next;
}

function landingFor(role: string | null | undefined, next: string | null): string {
  const home = homeFor(role);
  return next && next.startsWith(home) ? next : home;
}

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

/* ---------- sign in ---------- */

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your email or mobile number"),
  password: z.string().min(1, "Enter your password"),
});

export async function signInAction(_prev: FormState, form: FormData): Promise<FormState> {
  const values = { identifier: String(form.get("identifier") ?? "") };
  const parsed = loginSchema.safeParse({ identifier: form.get("identifier"), password: form.get("password") });
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error), values };
  const { identifier, password } = parsed.data;

  let role: string | null | undefined;
  try {
    if (identifier.includes("@")) {
      const res = await auth.api.signInEmail({
        body: { email: identifier.toLowerCase(), password },
        headers: await headers(),
      });
      role = (res.user as { role?: string }).role;
    } else {
      const phone = normalizeSriLankaMobile(identifier);
      if (!phone) {
        return { fieldErrors: { identifier: "Enter a valid email or Sri Lankan mobile (07X XXX XXXX)" }, values };
      }
      const user = await getDb()
        .collection<{ email: string }>("auth_user")
        .findOne({ phoneNumber: phone }, { projection: { email: 1 } });
      if (!user) return { error: "That login and password don't match.", values };
      const res = await auth.api.signInEmail({
        body: { email: user.email, password },
        headers: await headers(),
      });
      role = (res.user as { role?: string }).role;
    }
  } catch (error) {
    return { error: apiMessage(error, "Could not log you in. Please try again."), values };
  }
  redirect(landingFor(role, safeNext(form.get("next"))));
}

/* ---------- sign up ---------- */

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

const REGISTER_KEYS = ["name", "mobile", "email", "password", "school", "district", "examYear"] as const;

function readRegister(form: FormData) {
  const raw: Record<string, string> = {};
  for (const key of REGISTER_KEYS) raw[key] = String(form.get(key) ?? "");
  const { password: _pw, ...values } = raw; // never echo the password back
  void _pw;
  return { raw, values };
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

export type SignUpState = FormState & {
  /** "code" once the SMS was sent: the form asks for it next. */
  step?: "details" | "code";
  /** Where the code went, e.g. "077 123 4567". */
  sentTo?: string;
};

/** Step 1 (D-26): check the details, then text a code to the mobile. */
export async function startSignUpAction(_prev: SignUpState, form: FormData): Promise<SignUpState> {
  const { raw, values } = readRegister(form);
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) return { step: "details", fieldErrors: firstErrors(parsed.error), values };
  const taken = await takenErrors(parsed.data);
  if (taken) return { step: "details", fieldErrors: taken, values };
  try {
    await issueCode(parsed.data.mobile, "signup");
  } catch (error) {
    if (error instanceof OtpError) return { step: "code", sentTo: formatMobile(parsed.data.mobile), values, error: error.message };
    return { step: "details", error: smsFailure(error), values };
  }
  return { step: "code", sentTo: formatMobile(parsed.data.mobile), values };
}

/** Sends the sign-up code again (from the code step). */
export async function resendSignUpCodeAction(mobile: string): Promise<{ error?: string }> {
  const phone = normalizeSriLankaMobile(mobile);
  if (!phone) return { error: "Enter a valid Sri Lankan mobile." };
  if (await getDb().collection("auth_user").findOne({ phoneNumber: phone }, { projection: { _id: 1 } })) {
    return { error: "This mobile number already has an account. Log in instead." };
  }
  try {
    await issueCode(phone, "signup");
    return {};
  } catch (error) {
    return { error: smsFailure(error) };
  }
}

/** Step 2: check the code, then create the account (the user.create hook consumes the code). */
export async function completeSignUpAction(_prev: SignUpState, form: FormData): Promise<SignUpState> {
  const { raw, values } = readRegister(form);
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) return { step: "details", fieldErrors: firstErrors(parsed.error), values };
  const data = parsed.data;
  const sentTo = formatMobile(data.mobile);
  try {
    await verifyCode(data.mobile, "signup", String(form.get("code") ?? ""));
  } catch (error) {
    if (error instanceof OtpError) return { step: "code", sentTo, values, fieldErrors: { code: error.message } };
    throw error;
  }

  let role: string | null | undefined;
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
      headers: await headers(),
    });
    role = (res.user as { role?: string }).role;
  } catch (error) {
    const message = apiMessage(error, "Could not create your account. Please try again.");
    if (message.includes("email already exists")) {
      return { step: "details", fieldErrors: { email: "This email already has an account. Log in instead." }, values };
    }
    return { step: "details", error: message, values };
  }
  redirect(landingFor(role, null));
}
