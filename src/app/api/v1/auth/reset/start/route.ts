import { authFailure, readBody, route, text } from "@/lib/api/http";
import { startReset } from "@/lib/auth/core";

export const POST = route(async (req) => {
  const res = await startReset(text((await readBody(req)).identifier).trim());
  if (!res.ok) throw authFailure(res);
});
