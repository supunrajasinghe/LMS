import { ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { EXAM_ICON, examDetail } from "@/components/exams/exam-list";
import type { ExamRow } from "@/lib/api/types";
import { getLang, getT } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

/** The one thing to do now. */
export async function NextUp({ exam }: { exam?: ExamRow }) {
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const h = t.home;
  if (!exam) {
    return (
      <section className="flex items-center gap-3 rounded-2xl border bg-card p-4 sm:p-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-success/15 text-success"><CheckCircle2 className="size-5" /></span>
        <div>
          <h2 className="font-semibold">{h.allDone}</h2>
          <p className="text-sm text-muted-foreground">{h.allDoneHint}</p>
        </div>
      </section>
    );
  }
  const running = exam.state === "IN_PROGRESS";
  const Icon = EXAM_ICON[exam.type];
  return (
    <Link href={`/dashboard/exams/${exam.id}`} className="group relative block overflow-hidden rounded-2xl bg-hero p-5 text-hero-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:p-6">
      <Icon aria-hidden className="absolute -bottom-6 -right-4 size-36 opacity-10" strokeWidth={1.5} />
      <span className={cn("text-xs font-semibold", running ? "text-cta" : "text-hero-foreground/75")}>{running ? h.inProgress : h.nextUp}</span>
      <h2 className="mt-1 text-xl font-bold leading-snug [&:lang(si)]:leading-normal sm:text-2xl">{exam.title}</h2>
      <p className="mt-1 text-sm text-hero-foreground/80">{examDetail(exam, t, lang)}</p>
      <span className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-cta px-5 text-[0.95rem] font-semibold text-cta-foreground transition group-hover:brightness-105">
        {running ? h.resume : h.start} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
