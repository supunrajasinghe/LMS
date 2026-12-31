import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExamForm } from "@/components/admin/exam-form";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import { listBatches } from "@/lib/batches/queries";
import { getEditableExam } from "@/lib/exams/admin-queries";
import { addMonths, currentMonth } from "@/lib/months";

export const metadata: Metadata = { title: "Edit exam" };

export default async function EditExamPage({ params }: PageProps<"/admin/exams/[id]">) {
  await requireRole("ADMIN", "/admin/exams");
  const exam = await getEditableExam((await params).id);
  if (!exam) notFound();
  // Closed batches only when the paper is already in them.
  const batches = (await listBatches()).filter((b) => b.isActive || exam.batchIds.includes(b.id));
  const now = currentMonth();
  return (
    <>
      <PageHeader title="Edit exam" description={exam.title}>
        <Link href="/admin/exams" className="text-sm text-muted-foreground hover:text-foreground">← All exams</Link>
      </PageHeader>
      <div className="max-w-3xl">
        <ExamForm type={exam.type} exam={exam} batches={batches.map((b) => ({ id: b.id, title: b.title }))} months={[-2, -1, 0, 1, 2, 3].map((d) => addMonths(now, d))} defaultMonth={now} />
      </div>
    </>
  );
}
