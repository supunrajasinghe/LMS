import { ApiError, readBody, requireStudentSession, route, text } from "@/lib/api/http";
import { removeDevice, saveDevice, TOKEN_RE } from "@/lib/push/service";

function tokenOf(body: Record<string, unknown>) {
  const token = text(body.token);
  if (!TOKEN_RE.test(token)) throw new ApiError(400, "BAD_REQUEST", "Bad request.");
  return token;
}

/** This phone wants notifications (D-46). Sent at every start: it also keeps the language current. */
export const POST = route(async (req) => {
  const { user, sessionId } = await requireStudentSession(req);
  const body = await readBody(req);
  await saveDevice({ token: tokenOf(body), studentId: user.id, sessionId, lang: body.lang === "si" ? "si" : "en" });
});

/** Notifications switched off. Logging out needs no call: it forgets the phone by itself. */
export const DELETE = route(async (req) => {
  const { user } = await requireStudentSession(req);
  await removeDevice(tokenOf(await readBody(req)), user.id);
});
