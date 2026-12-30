import { Bell, BookOpenCheck, Camera, Download, ShieldCheck, WifiOff, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import { appUrl } from "@/lib/app-url";
import { getSite } from "@/lib/settings/site";
import { splitSiteName } from "@/lib/site";
import { studentApp } from "@/lib/student-app";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Student app", description: "Install the student app on an Android phone." };

const POINTS: [LucideIcon, string, string][] = [
  [BookOpenCheck, "Sit papers on your phone", "ප්‍රශ්න පත්‍ර දුරකථනයෙන්ම කරන්න"],
  [WifiOff, "Answers stay safe when the connection drops", "සම්බන්ධතාව බිඳුණත් පිළිතුරු සුරැකිව පවතී"],
  [Camera, "Photograph essay answers and bank slips", "රචනා පිළිතුරු සහ බැංකු ස්ලිප් ඡායාරූප ගන්න"],
  [Bell, "Know when a paper opens or is marked", "පත්‍රයක් විවෘත වූ විට සහ ලකුණු කළ විට දැනගන්න"],
];

/** English and Sinhala side by side: a student reads this before choosing a language anywhere. */
const steps = (short: string): [string, string][] => [
  ["Open this page on your Android phone and tap Download.", "ඔබේ Android දුරකථනයෙන් මේ පිටුව විවෘත කර Download ඔබන්න."],
  ["Open the downloaded file. If the phone asks, allow your browser to install apps.", "බාගත් ගොනුව විවෘත කරන්න. දුරකථනය ඇසුවොත්, යෙදුම් ස්ථාපනය කිරීමට බ්‍රව්සරයට අවසර දෙන්න."],
  [`Tap Install, then open ${short}.`, `Install ඔබා, ඉන්පසු ${short} විවෘත කරන්න.`],
  ["Log in with the same mobile number and password as on this website.", "මේ වෙබ් අඩවියේ භාවිත කරන දුරකථන අංකය සහ මුරපදයම යොදා පිවිසෙන්න."],
];

export default async function StudentAppPage() {
  const site = await getSite();
  const { apkUrl, version } = studentApp();
  const { short } = splitSiteName(site.name);
  const qr = apkUrl ? await QRCode.toDataURL(`${appUrl()}/app`, { margin: 1, width: 320 }) : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <section className="grid items-center gap-8 rounded-3xl border bg-card p-6 sm:p-10 md:grid-cols-[1fr_auto]">
        <div>
          <p className="text-sm font-medium text-primary">Android</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{short} student app</h1>
          <p className="mt-2 text-muted-foreground">Your classes, papers and marks, on your phone.</p>
          <p lang="si" className="text-muted-foreground">ඔබේ පන්ති, ප්‍රශ්න පත්‍ර සහ ලකුණු, ඔබේ දුරකථනයේ.</p>
          {apkUrl ? (
            <>
              <Button asChild size="lg" className="mt-6 h-12 px-6">
                <a href={apkUrl} download><Download /> Download for Android</a>
              </Button>
              <p className="mt-2 text-sm text-muted-foreground">Free{version && ` · Version ${version}`}</p>
            </>
          ) : (
            <div className="mt-6 rounded-xl bg-secondary px-4 py-3 text-sm">
              <p className="font-medium">The app is coming soon. Until then, everything works on this website.</p>
              <p lang="si">යෙදුම ළඟදීම. එතෙක් සියල්ල මේ වෙබ් අඩවියෙන් කළ හැකිය.</p>
              <Link href="/login" className="mt-2 inline-block font-medium text-primary hover:underline">Log in on the website</Link>
            </div>
          )}
        </div>
        {qr && (
          <figure className="hidden text-center md:block">
            {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made above */}
            <img src={qr} alt="QR code of this page" width={176} height={176} className="rounded-xl border bg-white p-2" />
            <figcaption className="mt-2 max-w-44 text-sm text-muted-foreground">Scan with your phone&apos;s camera</figcaption>
          </figure>
        )}
      </section>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {POINTS.map(([Icon, en, si]) => (
          <li key={en} className="flex gap-3 rounded-2xl border bg-card p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
            <div>
              <p className="font-medium">{en}</p>
              <p lang="si" className="text-sm text-muted-foreground">{si}</p>
            </div>
          </li>
        ))}
      </ul>

      {apkUrl && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">How to install <span lang="si" className="font-normal text-muted-foreground">· ස්ථාපනය කරන ආකාරය</span></h2>
          <ol className="mt-4 space-y-3">
            {steps(short).map(([en, si], i) => (
              <li key={en} className="flex gap-4 rounded-2xl border bg-card p-4">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{i + 1}</span>
                <div>
                  <p>{en}</p>
                  <p lang="si" className="text-sm text-muted-foreground">{si}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex gap-3 rounded-2xl border border-highlight/50 bg-highlight/10 p-4 text-sm">
            <ShieldCheck className="size-5 shrink-0" />
            <div>
              <p>Install the app only from this page. A copy sent by someone else may not be ours.</p>
              <p lang="si">යෙදුම මේ පිටුවෙන් පමණක් ස්ථාපනය කරන්න. වෙනත් අයෙකු එවන පිටපතක් අපගේ එකක් නොවිය හැකිය.</p>
            </div>
          </div>
        </section>
      )}

      <section className="mt-10 rounded-2xl border bg-card p-5">
        <h2 className="font-semibold">iPhone</h2>
        <p className="mt-1 text-sm text-muted-foreground">Use this website in Safari. To keep it on your home screen, tap Share, then Add to Home Screen.</p>
        <p lang="si" className="text-sm text-muted-foreground">Safari හි මේ වෙබ් අඩවිය භාවිත කරන්න. මුල් තිරයට එක් කිරීමට Share ඔබා, Add to Home Screen තෝරන්න.</p>
      </section>
    </div>
  );
}
