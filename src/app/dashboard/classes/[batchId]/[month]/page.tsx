import { ArrowLeft, Download, FileText, Lock, PlayCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExamList } from "@/components/exams/exam-list";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { getBatch } from "@/lib/batches/queries";
import { hasActiveCard } from "@/lib/cards/service";
import { countMonthMaterials, monthMaterials } from "@/lib/classes/queries";
import { listStudentExams } from "@/lib/exams/student-queries";
import { isMonthKey, monthLabel, payableMonths } from "@/lib/months";
import { youtubeEmbedUrl } from "@/lib/video";
import { getLang, getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Class month" };

function size(bytes: number | null) {
  if (!bytes) return "";
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default async function MonthPage({ params }: PageProps<"/dashboard/classes/[batchId]/[month]">) {
  const { batchId, month } = await params;
  const user = await requireRole("STUDENT", `/dashboard/classes/${batchId}/${month}`);
  if (!isMonthKey(month)) notFound();
  const batch = await getBatch(batchId);
  if (!batch) notFound();
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const label = monthLabel(month, "long", lang);

  const back = (
    <Link href="/dashboard/classes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" /> {t.month.back}
    </Link>
  );

  // The paid-content gate (spec §5): nothing of the month's content without an ACTIVE card.
  if (!(await hasActiveCard(user.id, batchId, month))) {
    const count = await countMonthMaterials(batchId, month);
    const payable = payableMonths().includes(month);
    return (
      <>
        <PageHeader title={label} description={batch.title}>{back}</PageHeader>
        <div className="rounded-2xl border bg-card px-6 py-12 text-center">
          <Lock className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-semibold">{t.month.lockedTitle}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.month.lockedBody(t.common.items(count), label)}
          </p>
          {payable && (
            <Button asChild className="mt-5">
              <Link href={`/dashboard/payments?batch=${batchId}&month=${month}`}>{t.month.payFor(monthLabel(month, "short", lang))}</Link>
            </Button>
          )}
        </div>
      </>
    );
  }

  const [items, exams] = await Promise.all([monthMaterials(batchId, month), listStudentExams(user.id, { batchId, month })]);
  const videos = items.filter((m) => m.type === "VIDEO");
  const files = items.filter((m) => m.type !== "VIDEO");

  return (
    <>
      <PageHeader title={label} description={batch.title}>{back}</PageHeader>
      {items.length === 0 && exams.length === 0 && (
        <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">
          {t.month.empty}
        </p>
      )}
      {videos.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 font-semibold">{t.month.lessons}</h2>
          <div className="grid gap-5 lg:grid-cols-2">
            {videos.map((v) => {
              const embed = youtubeEmbedUrl(v.videoUrl);
              return (
                <article key={v.id} className="overflow-hidden rounded-2xl border bg-card">
                  {embed ? (
                    <iframe src={embed} title={v.title} className="aspect-video w-full" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
                  ) : (
                    <div className="grid aspect-video place-items-center bg-muted"><PlayCircle className="size-10 text-muted-foreground" /></div>
                  )}
                  <div className="p-4">
                    <p className="font-medium">{v.title}</p>
                    {v.description && <p className="mt-1 text-sm text-muted-foreground">{v.description}</p>}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
      {exams.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 font-semibold">{t.month.exams}</h2>
          <ExamList exams={exams} empty="" />
        </section>
      )}
      {files.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">{t.month.tutes}</h2>
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
            {files.map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-4 py-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><FileText className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{f.title}</p>
                  <p className="text-xs text-muted-foreground">{t.month.types[f.type] ?? f.type}{f.fileSize ? ` · ${size(f.fileSize)}` : ""}</p>
                </div>
                {f.hasFile && (
                  <Button size="sm" variant="secondary" asChild>
                    {/* The link mints a 5-minute URL on each click (no shareable link). */}
                    <a href={`/api/files/material/${f.id}`} target="_blank" rel="noreferrer"><Download /> {t.month.open}</a>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
