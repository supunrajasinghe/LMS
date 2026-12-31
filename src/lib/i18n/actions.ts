"use server";
import { getSession } from "@/lib/auth/session";
import { setUserLang } from "@/lib/auth/lang";
import { toLang } from ".";

/** The language switch, for someone signed in: also on their account (D-52). */
export async function saveLangAction(lang: string): Promise<void> {
  const session = await getSession();
  if (session) await setUserLang(session.user.id, toLang(lang));
}
