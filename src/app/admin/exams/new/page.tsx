import type { Metadata } from "next";
import Link from "next/link";
import { ExamForm } from "@/components/admin/exam-form";
import { PageHeader } from "@/components/shell/page-header";
import { requireRole } from "@/lib/auth/session";
import { listBatches } from "@/lib/batches/queries";
import { addMonths, currentMonth } from "@/lib/months";

export const metadata: Metadata = { title: "New exam" };

export default async function NewExamPage({ searchParams }: PageProps<"/admin/exams/new">) {
  await requireRole("ADMIN", "/admin/exams/new");
  const type = (await searchParams).type === "ESSAY" ? "ESSAY" : "MCQ";
  const batches = await listBatches({ activeOnly: true });
  const now = currentMonth();
  return (
    <>
      <PageHeader title={type === "MCQ" ? "New MCQ exam" : "New essay paper"} description={type === "MCQ" ? "4–5 options per question, marked the moment the student submits." : "Students download the paper and upload photos of their answers."}>
        <Link href="/admin/exams" className="text-sm text-muted-foreground hover:text-foreground">← All exams</Link>
      </PageHeader>
      <div className="max-w-3xl">
        <ExamForm type={type} batches={batches.map((b) => ({ id: b.id, title: b.title }))} months={[-2, -1, 0, 1, 2, 3].map((d) => addMonths(now, d))} defaultMonth={now} />
      </div>
    </>
  );
}
