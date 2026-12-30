import { requireStudent, route } from "@/lib/api/http";
import { auth } from "@/lib/auth/auth";

export const POST = route(async (req) => {
  await requireStudent(req);
  await auth.api.signOut({ headers: new Headers({ authorization: req.headers.get("authorization")! }) });
});
