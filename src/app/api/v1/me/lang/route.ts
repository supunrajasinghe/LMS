import { ApiError, readBody, requireStudent, route } from "@/lib/api/http";
import { setUserLang } from "@/lib/auth/lang";

/** The language picked in the app, kept on the account (D-52). */
export const POST = route(async (req) => {
  const user = await requireStudent(req);
  const { lang } = await readBody(req);
  if (lang !== "en" && lang !== "si") throw new ApiError(400, "BAD_REQUEST", "Bad request.");
  await setUserLang(user.id, lang);
});
