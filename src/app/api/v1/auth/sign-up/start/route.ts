import { authFailure, readBody, route } from "@/lib/api/http";
import { startSignUp } from "@/lib/auth/core";

/** Step 1: checks the details and texts a code. Nothing is saved yet. */
export const POST = route(async (req): Promise<{ sentTo: string }> => {
  const res = await startSignUp(await readBody(req));
  if (!res.ok) throw authFailure(res);
  return { sentTo: res.sentTo };
});
