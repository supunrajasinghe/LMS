import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { siteEn, type SiteDict } from "./site-en";
import { siteSi } from "./site-si";
import { DICTS, LANG_COOKIE, toLang, type Dict, type Lang } from ".";

/** The visitor's chosen language (cookie), English by default. */
export const getLang = cache(async (): Promise<Lang> => toLang((await cookies()).get(LANG_COOKIE)?.value));

export async function getT(): Promise<Dict> {
  return DICTS[await getLang()];
}

/** Text of the public pages (D-50). */
export async function getSiteT(): Promise<SiteDict> {
  return (await getLang()) === "si" ? siteSi : siteEn;
}
