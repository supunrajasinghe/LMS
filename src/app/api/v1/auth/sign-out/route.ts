import { requireStudentSession, route } from "@/lib/api/http";
import { auth } from "@/lib/auth/auth";
import { removeSessionDevices } from "@/lib/push/service";

export const POST = route(async (req) => {
  const { sessionId } = await requireStudentSession(req);
  await removeSessionDevices(sessionId);
  await auth.api.signOut({ headers: new Headers({ authorization: req.headers.get("authorization")! }) });
});
