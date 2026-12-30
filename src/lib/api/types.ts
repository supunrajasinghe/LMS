/**
 * What /api/v1 sends to the student app (plan 0001 D-44). Pure: this file is
 * copied into the app by `npm run app:sync`. Dates are ISO strings.
 */
export type ApiErrorCode = "BAD_REQUEST" | "INVALID" | "SIGNED_OUT" | "FORBIDDEN" | "NOT_FOUND" | "TOO_MANY" | "ERROR";

export type ApiErrorBody = {
  code: ApiErrorCode;
  /** English; the app translates it with translateMessage(). Empty when `fields` says it all. */
  message: string;
  fields?: Record<string, string>;
  /** Sign-up only: the form to show next. */
  step?: "details" | "code";
  sentTo?: string;
};

export type ApiResponse<T> = { data: T; error?: undefined } | { data?: undefined; error: ApiErrorBody };

export type AppConfig = {
  /** Full and short institute name. */
  name: string;
  shortName: string;
  contact: { phone: string; whatsapp: string };
  /** Older app versions must update before they can go on. */
  minAppVersion: string;
};

export type Me = {
  id: string;
  name: string;
  studentCode: string | null;
  /** For display, e.g. "077 123 4567". */
  mobile: string;
  /** null when the student signed up with a mobile only. */
  email: string | null;
  school: string | null;
  district: string | null;
  examYear: string | null;
};

export type Session = { token: string };
