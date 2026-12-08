/**
 * UI gate only (plan 0001 D-8): a visitor without a session cookie is sent to
 * /login before /dashboard or /admin render. Role checks happen in the area
 * layouts and again in every server action and route handler.
 */
import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

export default function proxy(req: NextRequest) {
  if (getSessionCookie(req, { cookiePrefix: "lms" })) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*"],
};
