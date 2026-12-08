import "server-only";
import { cache } from "react";
import { getDb } from "@/lib/db/mongo";
import { siteDefaults, type SiteSettings } from "@/lib/site";

/**
 * Live institute details (plan 0001 D-28): the `settings` document `_id: "site"`
 * over the defaults in src/lib/site.ts. Read once per request.
 */
type SettingsDoc = { _id: string; value: Partial<SiteSettings>; updatedAt: Date; updatedBy?: string };

function merge(saved: Partial<SiteSettings> | undefined): SiteSettings {
  const d = siteDefaults;
  if (!saved) return d;
  return {
    ...d,
    ...saved,
    teacher: { ...d.teacher, ...saved.teacher },
    contact: { ...d.contact, ...saved.contact },
    bank: { ...d.bank, ...saved.bank },
    notices: { ...d.notices, ...saved.notices },
    highlights: saved.highlights ?? d.highlights,
    schedule: saved.schedule ?? d.schedule,
  };
}

const collection = () => getDb().collection<SettingsDoc>("settings");

export const getSite = cache(async (): Promise<SiteSettings> => {
  // `next build` has no database (Dokploy builds offline): bake the defaults.
  if (process.env.NEXT_PHASE === "phase-production-build") return siteDefaults;
  try {
    const doc = await collection().findOne({ _id: "site" });
    return merge(doc?.value);
  } catch (error) {
    console.error("[settings] read failed, using defaults:", error);
    return siteDefaults;
  }
});

export async function saveSite(value: SiteSettings, adminId: string) {
  await collection().updateOne(
    { _id: "site" },
    { $set: { value, updatedAt: new Date(), updatedBy: adminId } },
    { upsert: true },
  );
}
