/**
 * Server-side session access and role guards (plan 0001 D-8). Never trust a
 * user id or role from the client: always take it from here.
 */
import "server-only";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { auth, type Session } from "./auth";
import { homeFor, type Role } from "./fields";

/**
 * The current session read from the database (no cookie cache), once per
 * request, so a role change takes effect on the next request. Null when
 * signed out or when the store fails.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  try {
    return await auth.api.getSession({
      headers: await headers(),
      query: { disableCookieCache: true },
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("[auth] getSession failed:", error);
    return null;
  }
});

/**
 * The signed-in user with this role, or a redirect: to /login when signed
 * out, to the user's own area when the role does not match. For pages and
 * layouts; server actions use `assertRole`.
 */
export async function requireRole(role: Role, returnTo?: string) {
  const session = await getSession();
  if (!session) {
    redirect(returnTo ? `/login?next=${encodeURIComponent(returnTo)}` : "/login");
  }
  if (session.user.role !== role) redirect(homeFor(session.user.role));
  return session.user;
}

export class AuthError extends Error {
  constructor(public readonly status: 401 | 403) {
    super(status === 401 ? "Not signed in" : "Forbidden");
  }
}

/** For server actions and route handlers: the user with this role, or throws. */
export async function assertRole(role: Role) {
  const session = await getSession();
  if (!session) throw new AuthError(401);
  if (session.user.role !== role) throw new AuthError(403);
  return session.user;
}
