import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { adminText, type Tr } from "./admin";
import { siteEn, type SiteDict } from "./site-en";
import { siteSi } from "./site-si";
import { DICTS, LANG_COOKIE, toLang, translateMessage, type Dict, type Lang } from ".";

/** The visitor's chosen language (cookie), English by default. */
export const getLang = cache(async (): Promise<Lang> => toLang((await cookies()).get(LANG_COOKIE)?.value));

export async function getT(): Promise<Dict> {
  return DICTS[await getLang()];
}

/** Text of the public pages (D-50). */
export async function getSiteT(): Promise<SiteDict> {
  return (await getLang()) === "si" ? siteSi : siteEn;
}

/** Text of the teacher area (D-53). */
export async function getTr(): Promise<Tr> {
  return adminText(await getLang());
}

/** Shows a text the system wrote in English (a ready-made reason, a payment note) in the current language. */
export async function getTm(): Promise<(message: string) => string> {
  const t = await getT();
  return (message) => translateMessage(t, message);
}
