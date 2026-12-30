import { route } from "@/lib/api/http";
import type { AppConfig } from "@/lib/api/types";
import { getSite } from "@/lib/settings/site";
import { splitSiteName } from "@/lib/site";
import { studentApp } from "@/lib/student-app";

export const dynamic = "force-dynamic";

/** What the app asks first: names, contact, and whether it is too old to go on. */
export const GET = route(async (): Promise<AppConfig> => {
  const site = await getSite();
  const app = studentApp();
  return {
    name: site.name,
    shortName: splitSiteName(site.name).short,
    contact: site.contact,
    minAppVersion: app.minVersion,
    latestAppVersion: app.apkUrl ? app.version : null,
  };
});
