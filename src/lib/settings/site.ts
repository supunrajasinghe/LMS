import "server-only";
import { cache } from "react";
import { getDb } from "@/lib/db/mongo";
import { getLang } from "@/lib/i18n/server";
import { localizeSite, mergeSite, siteDefaults, type SiteSettings } from "@/lib/site";

/**
 * Live institute details (plan 0001 D-28): the `settings` document `_id: "site"`
 * over the defaults in src/lib/site.ts. Read once per request.
 */
type SettingsDoc = { _id: string; value: Partial<SiteSettings>; updatedAt: Date; updatedBy?: string };

const collection = () => getDb().collection<SettingsDoc>("settings");

export const getSite = cache(async (): Promise<SiteSettings> => {
  // `next build` has no database (Dokploy builds offline): bake the defaults.
  if (process.env.NEXT_PHASE === "phase-production-build") return siteDefaults;
  try {
    const doc = await collection().findOne({ _id: "site" });
    return mergeSite(doc?.value);
  } catch (error) {
    console.error("[settings] read failed, using defaults:", error);
    return siteDefaults;
  }
});

/** For pages a visitor reads: in their language (D-51). SMS and the teacher area use getSite(). */
export async function getLocalSite(): Promise<SiteSettings> {
  return localizeSite(await getSite(), await getLang());
}

export async function saveSite(value: SiteSettings, adminId: string) {
  await collection().updateOne(
    { _id: "site" },
    { $set: { value, updatedAt: new Date(), updatedBy: adminId } },
    { upsert: true },
  );
}
