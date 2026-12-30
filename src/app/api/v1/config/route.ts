import { route } from "@/lib/api/http";
import type { AppConfig } from "@/lib/api/types";
import { getSite } from "@/lib/settings/site";
import { splitSiteName } from "@/lib/site";

export const dynamic = "force-dynamic";

/** What the app asks first: names, contact, and whether it is too old to go on. */
export const GET = route(async (): Promise<AppConfig> => {
  const site = await getSite();
  return {
    name: site.name,
    shortName: splitSiteName(site.name).short,
    contact: site.contact,
    minAppVersion: process.env.STUDENT_APP_MIN_VERSION || "1.0.0",
  };
});
