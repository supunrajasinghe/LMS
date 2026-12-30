"use server";
/**
 * Forgot password by SMS (plan 0001 D-27). The answers never say whether an
 * account exists: an unknown login "gets a code" like any other (core.ts).
 */
import { redirect } from "next/navigation";
import { completeReset, startReset } from "./core";

export type ResetState = {
  step?: "find" | "code";
  identifier?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

export async function startResetAction(_prev: ResetState, form: FormData): Promise<ResetState> {
  const identifier = String(form.get("identifier") ?? "").trim();
  const res = await startReset(identifier);
  return res.ok ? { step: "code", identifier } : { step: "find", identifier, fieldErrors: res.fieldErrors };
}

export async function completeResetAction(_prev: ResetState, form: FormData): Promise<ResetState> {
  const identifier = String(form.get("identifier") ?? "");
  const res = await completeReset({ identifier, code: form.get("code"), password: form.get("password") });
  if (!res.ok) return { step: "code", identifier, error: res.error, fieldErrors: res.fieldErrors };
  redirect("/login?reset=1");
}
