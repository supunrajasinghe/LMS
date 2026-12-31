import { Bell, BookOpenCheck, Camera, Download, ShieldCheck, WifiOff } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import { appUrl } from "@/lib/app-url";
import { getSiteT } from "@/lib/i18n/server";
import { getSite } from "@/lib/settings/site";
import { splitSiteName } from "@/lib/site";
import { studentApp } from "@/lib/student-app";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { app: t } = await getSiteT();
  return { title: t.metaTitle, description: t.metaDescription };
}

const POINT_ICONS = [BookOpenCheck, WifiOff, Camera, Bell];

export default async function StudentAppPage() {
  const [site, { app: t }] = await Promise.all([getSite(), getSiteT()]);
  const { apkUrl, version } = studentApp();
  const { short } = splitSiteName(site.name);
  const qr = apkUrl ? await QRCode.toDataURL(`${appUrl()}/app`, { margin: 1, width: 320 }) : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <section className="grid items-center gap-8 rounded-3xl bg-hero p-6 text-hero-foreground sm:p-10 md:grid-cols-[1fr_auto]">
        <div>
          <p className="text-sm font-semibold text-cta">Android</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{t.title(short)}</h1>
          <p className="mt-2 text-hero-foreground/85">{t.intro}</p>
          {apkUrl ? (
            <>
              <Button asChild size="lg" variant="cta" className="mt-6 h-12 px-6 text-base">
                <a href={apkUrl} download><Download /> {t.download}</a>
              </Button>
              <p className="mt-2 text-sm text-hero-foreground/85">{t.free}{version && ` · ${t.version(version)}`}</p>
            </>
          ) : (
            <div className="mt-6 rounded-xl bg-white/10 px-4 py-3 text-sm">
              <p className="font-medium">{t.soon}</p>
              <Link href="/login" className="mt-2 inline-block font-semibold text-cta hover:underline">{t.loginHere}</Link>
            </div>
          )}
        </div>
        {qr && (
          <figure className="hidden text-center md:block">
            {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made above */}
            <img src={qr} alt={t.qrAlt} width={176} height={176} className="rounded-xl border bg-white p-2" />
            <figcaption className="mt-2 max-w-44 text-sm text-hero-foreground/85">{t.scan}</figcaption>
          </figure>
        )}
      </section>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {t.points.map((point, i) => {
          const Icon = POINT_ICONS[i];
          return (
            <li key={point} className="flex gap-3 rounded-2xl border bg-card p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
              <p className="self-center font-medium">{point}</p>
            </li>
          );
        })}
      </ul>

      {apkUrl && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">{t.howTo}</h2>
          <ol className="mt-4 space-y-3">
            {t.steps(short).map((step, i) => (
              <li key={step} className="flex gap-4 rounded-2xl border bg-card p-4">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{i + 1}</span>
                <p className="self-center">{step}</p>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex gap-3 rounded-2xl border border-highlight/50 bg-highlight/10 p-4 text-sm">
            <ShieldCheck className="size-5 shrink-0" />
            <p>{t.onlyHere}</p>
          </div>
        </section>
      )}

      <section className="mt-10 rounded-2xl border bg-card p-5">
        <h2 className="font-semibold">iPhone</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t.iphone}</p>
      </section>
    </div>
  );
}
