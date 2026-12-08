import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { DICTS, LANG_COOKIE, toLang, type Dict, type Lang } from ".";

/** The student's chosen language (cookie), English by default. */
export const getLang = cache(async (): Promise<Lang> => toLang((await cookies()).get(LANG_COOKIE)?.value));

export async function getT(): Promise<Dict> {
  return DICTS[await getLang()];
}
