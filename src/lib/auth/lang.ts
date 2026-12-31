import "server-only";
import { ObjectId } from "mongodb";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db/mongo";
import { LANG_COOKIE, LANG_COOKIE_AGE, toLang, type Lang } from "@/lib/i18n";

/** The language on the account (D-52): what a new device starts with. */
export async function setUserLang(userId: string, lang: Lang) {
  await getDb().collection("auth_user").updateOne({ _id: new ObjectId(userId) }, { $set: { lang } });
}

/**
 * After signing in on the website. A choice made on this device stays, and
 * fills an account that has none; a device without one takes the account's.
 */
export async function matchLang(user: { id: string; lang: Lang | null }) {
  const jar = await cookies();
  const here = jar.get(LANG_COOKIE)?.value;
  if (here && !user.lang) await setUserLang(user.id, toLang(here));
  if (!here && user.lang) jar.set(LANG_COOKIE, user.lang, { path: "/", maxAge: LANG_COOKIE_AGE, sameSite: "lax" });
}
