import type { Metadata } from "next";
import Link from "next/link";
import { ExamForm } from "@/components/admin/exam-form";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import { listBatches } from "@/lib/batches/queries";
import { EXAM_TYPES, type ExamType } from "@/lib/exams/constants";
import { addMonths, currentMonth } from "@/lib/months";
import type { AdminText } from "@/lib/i18n/admin";
import { getTr } from "@/lib/i18n/server";

const HEADINGS: Record<ExamType, { title: AdminText; description: AdminText }> = {
  MCQ: { title: "New MCQ exam", description: "Questions with one answer, several answers or a short written answer. Choice questions are marked at once." },
  ESSAY: { title: "New essay paper", description: "Students download the paper and upload photos of their answers." },
  SHEET: { title: "New answer sheet", description: "You mail or hand out the questions yourself. Students see only the sections and the spaces for their answers." },
};

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("New exam") });

export default async function NewExamPage({ searchParams }: PageProps<"/admin/exams/new">) {
  const tr = await getTr();
  await requireRole("ADMIN", "/admin/exams/new");
  const wanted = (await searchParams).type;
  const type = EXAM_TYPES.find((t) => t === wanted) ?? "MCQ";
  const batches = await listBatches({ activeOnly: true });
  const now = currentMonth();
  return (
    <>
      <PageHeader title={tr(HEADINGS[type].title)} description={tr(HEADINGS[type].description)}>
        <Link href="/admin/exams" className="text-sm text-muted-foreground hover:text-foreground">← {tr("All exams")}</Link>
      </PageHeader>
      <div className="max-w-3xl">
        <ExamForm type={type} batches={batches.map((b) => ({ id: b.id, title: b.title }))} months={[-2, -1, 0, 1, 2, 3].map((d) => addMonths(now, d))} defaultMonth={now} />
      </div>
    </>
  );
}
