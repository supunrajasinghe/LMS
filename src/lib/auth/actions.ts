"use server";
/**
 * Sign-up and sign-in run as server actions so the server normalizes the
 * mobile, picks email vs mobile sign-in, and redirects by role. The rules
 * live in core.ts, shared with the student app's API.
 */
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { completeSignUp, REGISTER_KEYS, resendSignUpCode, signIn, startSignUp } from "./core";
import { homeFor } from "./fields";
import { matchLang } from "./lang";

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

export async function signInAction(_prev: FormState, form: FormData): Promise<FormState> {
  const identifier = String(form.get("identifier") ?? "");
  const res = await signIn({ identifier, password: form.get("password") ?? "" }, await headers());
  if (!res.ok) return { error: res.error, fieldErrors: res.fieldErrors, values: { identifier } };
  await matchLang(res.user);
  redirect(landingFor(res.role, safeNext(form.get("next"))));
}

function readRegister(form: FormData) {
  const raw: Record<string, string> = {};
  for (const key of REGISTER_KEYS) raw[key] = String(form.get(key) ?? "");
  const { password: _pw, ...values } = raw; // never echo the password back
  void _pw;
  return { raw, values };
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
  const res = await startSignUp(raw);
  if (res.ok) return { step: "code", sentTo: res.sentTo, values };
  return { step: res.step, sentTo: res.sentTo, error: res.error, fieldErrors: res.fieldErrors, values };
}

/** Sends the sign-up code again (from the code step). */
export async function resendSignUpCodeAction(mobile: string): Promise<{ error?: string }> {
  const res = await resendSignUpCode(String(mobile));
  return res.ok ? {} : { error: res.error };
}

/** Step 2: check the code, then create the account. */
export async function completeSignUpAction(_prev: SignUpState, form: FormData): Promise<SignUpState> {
  const { raw, values } = readRegister(form);
  const res = await completeSignUp(raw, String(form.get("code") ?? ""), await headers());
  if (!res.ok) return { step: res.step, sentTo: res.sentTo, error: res.error, fieldErrors: res.fieldErrors, values };
  await matchLang(res.user);
  redirect(landingFor(res.role, null));
}
