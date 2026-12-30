import { authFailure, readBody, route, text } from "@/lib/api/http";
import { completeReset } from "@/lib/auth/core";

/** Sets the new password and signs every device out; the app then asks to sign in. */
export const POST = route(async (req) => {
  const body = await readBody(req);
  const res = await completeReset({ identifier: text(body.identifier), code: text(body.code), password: text(body.password) });
  if (!res.ok) throw authFailure(res);
});
