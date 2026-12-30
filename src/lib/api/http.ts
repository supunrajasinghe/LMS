import "server-only";
/** Shared by every /api/v1 route: one response shape, one place for errors and the student check (plan 0001 D-44). */
import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth/auth";
import type { Fail } from "@/lib/auth/core";
import { AuthError } from "@/lib/auth/session";
import type { ApiErrorBody, ApiErrorCode } from "./types";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ApiErrorCode,
    message = "",
    public readonly extra: Omit<ApiErrorBody, "code" | "message"> = {},
  ) {
    super(message);
  }
}

const headers = { "Cache-Control": "private, no-store" };

function errorResponse(status: number, error: ApiErrorBody) {
  return NextResponse.json({ error }, { status, headers });
}

/** Wraps a handler: its return value becomes `{ data }`, a thrown error becomes `{ error }`. */
export function route<C = unknown>(handler: (req: NextRequest, ctx: C) => Promise<unknown>) {
  return async (req: NextRequest, ctx: C) => {
    try {
      return NextResponse.json({ data: (await handler(req, ctx)) ?? null }, { headers });
    } catch (error) {
      unstable_rethrow(error);
      if (error instanceof ApiError) return errorResponse(error.status, { code: error.code, message: error.message, ...error.extra });
      if (error instanceof AuthError) {
        return errorResponse(error.status, { code: error.status === 401 ? "SIGNED_OUT" : "FORBIDDEN", message: error.message });
      }
      console.error(`[api] ${req.method} ${req.nextUrl.pathname} failed:`, error);
      return errorResponse(500, { code: "ERROR", message: "Something went wrong. Please try again." });
    }
  };
}

/**
 * The signed-in student. Only the app's bearer token is looked at, never a
 * browser cookie, so another website can't make a signed-in browser call this API.
 */
export async function requireStudent(req: NextRequest) {
  const authorization = req.headers.get("authorization") ?? "";
  const session = authorization
    ? await auth.api.getSession({ headers: new Headers({ authorization }), query: { disableCookieCache: true } })
    : null;
  if (!session) throw new AuthError(401);
  if (session.user.role !== "STUDENT") throw new AuthError(403);
  return session.user;
}

const MAX_BODY_BYTES = 64 * 1024;

export async function readBody(req: NextRequest): Promise<Record<string, unknown>> {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) throw new ApiError(413, "BAD_REQUEST", "Request is too large.");
  const text = await req.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) throw new ApiError(413, "BAD_REQUEST", "Request is too large.");
  try {
    const body: unknown = JSON.parse(text);
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {}
  throw new ApiError(400, "BAD_REQUEST", "Bad request.");
}

/** Text from a JSON body; anything that isn't text counts as empty. */
export const text = (value: unknown): string => (typeof value === "string" ? value : "");

/** A refused sign-in, sign-up or reset as an API error. */
export function authFailure(fail: Fail & { step?: "details" | "code"; sentTo?: string }): ApiError {
  const { error = "", fieldErrors: fields, limited, step, sentTo } = fail;
  return limited ? new ApiError(429, "TOO_MANY", error) : new ApiError(422, "INVALID", error, { fields, step, sentTo });
}
