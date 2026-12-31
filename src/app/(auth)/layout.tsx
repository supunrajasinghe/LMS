import { BookOpenCheck, ShieldCheck, Smartphone } from "lucide-react";
import { LanguageSwitch } from "@/components/i18n/language-switch";
import { Logo } from "@/components/site/logo";
import { TeacherAvatar } from "@/components/site/teacher-photo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { I18nProvider } from "@/lib/i18n/client";
import { getLang, getT } from "@/lib/i18n/server";
import { getLocalSite } from "@/lib/settings/site";

const icons = [BookOpenCheck, Smartphone, ShieldCheck];

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const [site, lang, t] = await Promise.all([getLocalSite(), getLang(), getT()]);
  const points = t.auth.points.map((text, i) => ({ icon: icons[i], text }));
  // "උ/පෙළ" and "A/L" stay on one line.
  const headline = t.auth.headline(site.teacher.subject, site.teacher.name).replaceAll("/", "/\u2060");
  const switches = <><LanguageSwitch /><ThemeToggle /></>;
  return (
    <I18nProvider lang={lang}>
      <div className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[1fr_1.1fr]">
        {/* Phone: a short blue top. Laptop: the left half. */}
        <aside className="bg-hero px-4 pb-14 pt-4 text-hero-foreground sm:px-8 lg:flex lg:flex-col lg:p-10">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 [&_a>span:first-child]:bg-white [&_a>span:first-child]:text-hero [&_a]:text-hero-foreground"><Logo name={site.name} /></div>
            <div className="flex shrink-0 items-center gap-2 lg:hidden">{switches}</div>
          </div>
          <div className="mt-6 flex items-center gap-4 lg:mt-auto lg:block lg:max-w-md">
            <TeacherAvatar teacher={site.teacher} className="bg-white/15 text-white lg:mb-6 lg:size-40 lg:rounded-3xl lg:text-6xl" />
            <p className="text-balance text-lg font-bold leading-snug lg:text-3xl lg:leading-tight [&:lang(si)]:leading-normal">{headline}</p>
          </div>
          <ul className="mt-8 hidden max-w-md space-y-4 lg:block">
            {points.map((p) => (
              <li key={p.text} className="flex gap-3 text-hero-foreground/90">
                <p.icon className="mt-0.5 size-5 shrink-0" />
                <span>{p.text}</span>
              </li>
            ))}
          </ul>
        </aside>
        <main className="flex min-w-0 flex-1 flex-col px-4 pb-8 sm:px-8 lg:py-6">
          <div className="hidden items-center justify-end gap-2 lg:flex">{switches}</div>
          <div className="mx-auto -mt-8 w-full max-w-md rounded-2xl border bg-card p-5 sm:p-7 lg:my-auto lg:border-0 lg:bg-transparent lg:p-0 lg:py-10">{children}</div>
        </main>
      </div>
    </I18nProvider>
  );
}
