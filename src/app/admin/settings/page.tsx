import type { Metadata } from "next";
import { SettingsForm } from "@/components/admin/settings-form";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import { getSite } from "@/lib/settings/site";
import { storage } from "@/lib/storage";
import { getTr } from "@/lib/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Settings") });

export default async function SettingsPage() {
  const tr = await getTr();
  await requireRole("ADMIN", "/admin/settings");
  const site = await getSite();
  const smsLive = (process.env.SMS_PROVIDER ?? "console").toLowerCase() === "fitsms";
  return (
    <>
      <PageHeader title={tr("Settings")} description={tr("Your institute details on the home page, the bank account students pay into, and SMS notices.")} />
      <SettingsForm
        initial={site}
        photoUrl={site.teacher.photoKey ? storage().publicUrl(site.teacher.photoKey) : null}
        smsLive={smsLive}
      />
    </>
  );
}
