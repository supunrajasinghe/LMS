import { z } from "zod";

/** What every form server action returns. */
export type ActionState = {
  ok?: boolean;
  /** Unique per success (e.g. the new record id), so forms can reset by key. */
  id?: string;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

/** Plain string values of the named fields (never React's $ACTION_* internals). */
export function pick(form: FormData, keys: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of keys) out[k] = String(form.get(k) ?? "");
  return out;
}
