import { authFailure, readBody, route, text } from "@/lib/api/http";
import type { Session } from "@/lib/api/types";
import { completeSignUp } from "@/lib/auth/core";

/** Step 2: the same details again plus the code; creates the account and signs in. */
export const POST = route(async (req): Promise<Session> => {
  const body = await readBody(req);
  const res = await completeSignUp(body, text(body.code), req.headers);
  if (!res.ok) throw authFailure(res);
  return { token: res.token };
});
