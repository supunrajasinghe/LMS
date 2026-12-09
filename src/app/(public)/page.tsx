import { ArrowRight, CalendarDays, CheckCircle2, Clock, CreditCard, MapPin, MonitorPlay, PenLine, UserPlus } from "lucide-react";
import Link from "next/link";
import { MaterialGrid } from "@/components/materials/material-card";
import { TypeFilter } from "@/components/materials/type-filter";
import { Button } from "@/components/ui/button";
import { listPublicMaterials, parseMaterialType } from "@/lib/materials/public";
import { getSite } from "@/lib/settings/site";
import { storage } from "@/lib/storage";

export const dynamic = "force-dynamic";

const steps = [
  { icon: UserPlus, title: "Register free", body: "Create your student account with your mobile number and get your student code." },
  { icon: CreditCard, title: "Activate your monthly card", body: "Pay the class fee by bank slip, cash at class, or online. Your month unlocks once it's confirmed." },
  { icon: MonitorPlay, title: "Learn and practise", body: "Watch lessons, download tutes, sit timed MCQ papers and get your essays marked." },
];

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const type = parseMaterialType(sp.type);
  const [materials, site] = await Promise.all([listPublicMaterials({ type, limit: 6 }), getSite()]);
  const photo = site.teacher.photoKey ? storage().publicUrl(site.teacher.photoKey) : null;

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_80%_-10%,oklch(0.9_0.06_264/.7),transparent),radial-gradient(40rem_24rem_at_-10%_10%,oklch(0.95_0.06_80/.6),transparent)] dark:bg-[radial-gradient(60rem_30rem_at_80%_-10%,oklch(0.4_0.12_264/.45),transparent),radial-gradient(40rem_24rem_at_-10%_10%,oklch(0.45_0.08_70/.18),transparent)]"
        />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-12 sm:px-6 md:grid-cols-[1.15fr_0.85fr] md:pb-20 md:pt-20">
          <div>
            {site.announcement && (
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border bg-card/80 px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs">
                <span className="size-1.5 rounded-full bg-success" /> {site.announcement}
              </p>
            )}
            <h1 className=" text-balance text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
              A/L {site.teacher.subject}, <span className="text-primary">taught to score.</span>
            </h1>
            {site.teacher.subjectSi && (
              <p lang="si" className="mt-3 text-lg font-medium text-muted-foreground">
                උසස් පෙළ {site.teacher.subjectSi} — පන්ති, පසුගිය ප්‍රශ්න පත්‍ර සහ ඔන්ලයින් විභාග
              </p>
            )}
            <p className="mt-4 max-w-xl text-pretty text-muted-foreground">
              Join {site.teacher.name}&apos;s classes in the hall or online. Monthly tutes, recorded lessons,
              timed MCQ papers with instant results, and structured essays marked by the teacher.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild className="h-11 px-6">
                <Link href="/register">
                  Register as a student <ArrowRight />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="h-11 px-6">
                <Link href="#free-materials">Browse free papers</Link>
              </Button>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-3xl border bg-card p-6 shadow-lg shadow-primary/5">
              <div className="flex items-center gap-4">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt={site.teacher.name} className="size-16 rounded-2xl object-cover" />
                ) : (
                  <div className="grid size-16 place-items-center rounded-2xl bg-primary/10 text-2xl font-semibold text-primary">
                    {(site.teacher.name.trim().split(/\s+/).pop() ?? "T")[0]}
                  </div>
                )}
                <div>
                  <p className="font-semibold">{site.teacher.name}</p>
                  {/* One qualification per line: separate them with " · " in Settings. */}
                  {site.teacher.title.split(/\s+·\s+/).filter(Boolean).map((q) => (
                    <p key={q} className="text-sm text-muted-foreground">{q}</p>
                  ))}
                </div>
              </div>
              <ul className="mt-6 space-y-3 text-sm">
                {site.highlights.map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="absolute -bottom-5 -left-4 hidden rounded-2xl border bg-card px-4 py-3 shadow-md sm:block">
              <p className="flex items-center gap-2 text-sm font-medium">
                <PenLine className="size-4 text-primary" /> Online MCQ · instant marks
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-y bg-card/60">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 sm:px-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <div key={s.title} className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <s.icon className="size-5" />
              </span>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Step {i + 1}</p>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Schedule */}
      {site.schedule.length > 0 && (
        <section id="schedule" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6">
          <div className="mb-6">
            <h2 className="text-2xl font-semibold tracking-tight">Class schedule</h2>
            <p className="mt-1 text-muted-foreground">Hall and online batches for each A/L year.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {site.schedule.map((c, i) => (
              <div key={`${c.batch}-${i}`} className="rounded-2xl border bg-card p-5 shadow-xs">
                <p className="font-semibold">{c.batch}</p>
                <dl className="mt-4 space-y-2 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2"><CalendarDays className="size-4" /><dd>{c.day}</dd></div>
                  <div className="flex items-center gap-2"><Clock className="size-4" /><dd>{c.time}</dd></div>
                  <div className="flex items-center gap-2"><MapPin className="size-4" /><dd>{c.mode}</dd></div>
                </dl>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Free materials */}
      <section id="free-materials" className="scroll-mt-20 bg-secondary/50">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Free learning materials</h2>
              <p className="mt-1 text-muted-foreground">Past papers, model papers, notes and seminar recordings — no login needed.</p>
            </div>
            <Button variant="outline" asChild>
              <Link href={type ? `/materials?type=${type}` : "/materials"}>
                See all <ArrowRight />
              </Link>
            </Button>
          </div>
          <div className="mb-5">
            <TypeFilter basePath="/" active={type} hash="free-materials" />
          </div>
          <MaterialGrid materials={materials} />
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-primary px-6 py-10 text-primary-foreground sm:px-10 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Ready for your A/L?</h2>
            <p className="mt-1 text-primary-foreground/80">Register in a minute and get your student code today.</p>
          </div>
          <Button size="lg" variant="secondary" asChild className="h-11 px-6">
            <Link href="/register">Create student account <ArrowRight /></Link>
          </Button>
        </div>
      </section>
    </>
  );
}
