import { authFailure, readBody, route, text } from "@/lib/api/http";
import { resendSignUpCode } from "@/lib/auth/core";

export const POST = route(async (req) => {
  const res = await resendSignUpCode(text((await readBody(req)).mobile));
  if (!res.ok) throw authFailure(res);
});
