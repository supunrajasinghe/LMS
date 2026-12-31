import { ArrowLeft, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Files, Lessons } from "@/components/dashboard/materials";
import { ExamList } from "@/components/exams/exam-list";
import { examRow } from "@/lib/exams/student-view";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { getBatch } from "@/lib/batches/queries";
import { hasActiveCard } from "@/lib/cards/service";
import { countMonthMaterials, monthMaterials } from "@/lib/classes/queries";
import { listStudentExams } from "@/lib/exams/student-queries";
import { isMonthKey, monthLabel, payableMonths } from "@/lib/months";
import { getLang, getSiteT, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).titles.month };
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
          <Lessons lessons={videos} />
        </section>
      )}
      {exams.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 font-semibold">{t.month.exams}</h2>
          <ExamList exams={exams.map(examRow)} />
        </section>
      )}
      {files.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">{t.month.tutes}</h2>
          <Files files={files} />
        </section>
      )}
    </>
  );
}
