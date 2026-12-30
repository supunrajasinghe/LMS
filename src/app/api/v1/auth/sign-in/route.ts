import { ApiError, authFailure, readBody, route, text } from "@/lib/api/http";
import type { Session } from "@/lib/api/types";
import { auth } from "@/lib/auth/auth";
import { signIn } from "@/lib/auth/core";

export const POST = route(async (req): Promise<Session> => {
  const body = await readBody(req);
  const res = await signIn({ identifier: text(body.identifier), password: text(body.password) }, req.headers);
  if (!res.ok) throw authFailure(res);
  if (res.role !== "STUDENT") {
    // The app is for students only: don't leave a teacher's session behind.
    await auth.api.signOut({ headers: new Headers({ authorization: `Bearer ${res.token}` }) });
    throw new ApiError(403, "FORBIDDEN", "This app is for students. Teachers use the website.");
  }
  return { token: res.token };
});
