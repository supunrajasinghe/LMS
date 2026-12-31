import { ArrowRight, CalendarDays, CheckCircle2, Clock, CreditCard, MapPin, MessageCircle, MonitorPlay, PenLine, UserPlus } from "lucide-react";
import Link from "next/link";
import { MaterialGrid } from "@/components/materials/material-card";
import { TypeFilter } from "@/components/materials/type-filter";
import { qualifications, TeacherAvatar, teacherPhotoUrl } from "@/components/site/teacher-photo";
import { Button } from "@/components/ui/button";
import { getLang, getSiteT } from "@/lib/i18n/server";
import { listPublicMaterials, parseMaterialType } from "@/lib/materials/public";
import { getLocalSite } from "@/lib/settings/site";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STEP_ICONS = [UserPlus, CreditCard, MonitorPlay];

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const type = parseMaterialType(sp.type);
  const [materials, site, lang, { home: t }] = await Promise.all([listPublicMaterials({ type, limit: 6 }), getLocalSite(), getLang(), getSiteT()]);
  const { teacher, contact } = site;
  const photo = teacherPhotoUrl(teacher);

  return (
    <>
      {/* Top: what, who, and the one next step */}
      <section className="bg-hero text-hero-foreground">
        <div className={cn("mx-auto grid max-w-6xl items-center gap-9 px-4 pb-10 pt-9 sm:px-6 sm:pb-14 sm:pt-14 lg:gap-14", photo ? "lg:grid-cols-[1fr_22rem]" : "lg:grid-cols-[1fr_25rem]")}>
          <div>
            {site.announcement && (
              <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium">
                <span className="size-2 shrink-0 rounded-full bg-cta" /> {site.announcement}
              </p>
            )}
            <h1 className="text-balance text-4xl font-bold leading-[1.12] tracking-tight sm:text-5xl [&:lang(si)]:text-3xl [&:lang(si)]:leading-[1.45] [&:lang(si)]:sm:text-4xl [&:lang(si)]:sm:leading-[1.4]">
              {t.headline(teacher.subject)} <span className="leading-[inherit] text-cta">{t.headlineEnd}</span>
            </h1>
            {lang === "en" && teacher.subjectSi && (
              <p lang="si" className="mt-3 text-lg font-medium text-hero-foreground/90">
                උසස් පෙළ {teacher.subjectSi} — පන්ති, පසුගිය ප්‍රශ්න පත්‍ර සහ ඔන්ලයින් විභාග
              </p>
            )}
            <p className="mt-4 max-w-xl text-pretty leading-relaxed text-hero-foreground/85">{t.intro(teacher.name)}</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" variant="cta" asChild className="h-12 px-6 text-base">
                <Link href="/register">{t.registerCta} <ArrowRight /></Link>
              </Button>
              <Button size="lg" asChild className="h-12 border border-white/40 bg-transparent px-6 text-base text-hero-foreground hover:bg-white/10">
                <Link href="#free-materials">{t.browse}</Link>
              </Button>
            </div>
            <p className="mt-5 flex items-center gap-2 text-sm text-hero-foreground/85"><PenLine className="size-4 shrink-0" /> {t.mcqBadge}</p>
          </div>

          <div className="mx-auto w-full max-w-md overflow-hidden rounded-3xl bg-card text-card-foreground">
            {photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt={teacher.name} width={704} height={704} fetchPriority="high" className="aspect-square w-full object-cover object-top" />
            )}
            <div className="p-5 sm:p-6">
              <div className="flex items-start gap-4">
                {!photo && <TeacherAvatar teacher={teacher} />}
                <div className="min-w-0">
                  <p className="text-lg font-bold">{teacher.name}</p>
                  {qualifications(teacher.title).map((q) => (
                    <p key={q} className="mt-1 text-sm text-muted-foreground">{q}</p>
                  ))}
                </div>
              </div>
              {!photo && site.highlights.length > 0 && <Highlights items={site.highlights} className="mt-5 space-y-3 border-t pt-5" />}
            </div>
          </div>
        </div>
      </section>

      {/* Beside a photo the card has no room for them */}
      {photo && site.highlights.length > 0 && (
        <section className="border-b bg-card">
          <Highlights items={site.highlights} className="mx-auto grid max-w-6xl gap-3 px-4 py-6 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:gap-6" />
        </section>
      )}

      {/* Schedule */}
      {site.schedule.length > 0 && (
        <section id="schedule" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-12 sm:px-6 sm:py-14">
          <h2 className="text-2xl font-bold tracking-tight">{t.scheduleTitle}</h2>
          <p className="mt-1 text-muted-foreground">{t.scheduleBody}</p>
          <ul className="mt-6 grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
            {site.schedule.map((c, i) => (
              <li key={`${c.batch}-${i}`} className="rounded-2xl border bg-card p-5">
                <p className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 text-sm font-semibold text-primary"><CalendarDays className="size-4 shrink-0" /> <span>{c.day}</span></p>
                <h3 className="mt-3 text-lg font-bold leading-snug">{c.batch}</h3>
                <p className="mt-2 flex items-center gap-2 font-medium tabular-nums"><Clock className="size-4 shrink-0 text-muted-foreground" /> {c.time}</p>
                <p className="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="size-4 shrink-0" /> {c.mode}</p>
              </li>
            ))}
          </ul>
          {contact.whatsapp && (
            <Button variant="outline" asChild className="mt-5 h-12 w-full sm:h-11 sm:w-auto">
              <a href={`https://wa.me/${contact.whatsapp}`} target="_blank" rel="noreferrer"><MessageCircle /> {t.ask}</a>
            </Button>
          )}
        </section>
      )}

      {/* Free materials */}
      <section id="free-materials" className="scroll-mt-16 border-y bg-secondary/50">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:py-14 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight">{t.freeTitle}</h2>
          <p className="mb-5 mt-1 text-muted-foreground">{t.freeBody}</p>
          <div className="mb-5">
            <TypeFilter basePath="/" active={type} hash="free-materials" />
          </div>
          <MaterialGrid materials={materials} />
          <Button variant="outline" asChild className="mt-5 h-12 w-full sm:h-11 sm:w-auto">
            <Link href={type ? `/materials?type=${type}` : "/materials"}>{t.seeAll} <ArrowRight /></Link>
          </Button>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14">
        <h2 className="text-2xl font-bold tracking-tight">{t.howTitle}</h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-3">
          {t.steps.map((s, i) => {
            const Icon = STEP_ICONS[i];
            return (
              <li key={s.title} className="flex gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-6" />
                </span>
                <div>
                  <p className="text-sm font-medium text-primary">{t.step(i + 1)}</p>
                  <h3 className="text-lg font-bold leading-snug">{s.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* The same next step again, for those who read to the end */}
      <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
        <div className="flex flex-col gap-5 rounded-3xl border border-cta/50 bg-cta/10 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">{t.readyTitle}</h2>
            <p className="mt-1 text-muted-foreground">{t.readyBody}</p>
          </div>
          <Button size="lg" asChild className="h-12 px-6 text-base">
            <Link href="/register">{t.readyCta} <ArrowRight /></Link>
          </Button>
        </div>
      </section>
    </>
  );
}

function Highlights({ items, className }: { items: string[]; className: string }) {
  return (
    <ul className={cn("text-sm", className)}>
      {items.map((item) => (
        <li key={item} className="flex gap-2.5"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" /> <span>{item}</span></li>
      ))}
    </ul>
  );
}
