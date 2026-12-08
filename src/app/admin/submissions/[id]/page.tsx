import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GradeForm } from "@/components/admin/grade-form";
import { PhotoViewer } from "@/components/admin/photo-viewer";
import { requireRole } from "@/lib/auth/session";
import { getMarking } from "@/lib/exams/marking";

export const metadata: Metadata = { title: "Mark answers" };

export default async function MarkSubmissionPage({ params }: PageProps<"/admin/submissions/[id]">) {
  await requireRole("ADMIN", "/admin/submissions");
  const m = await getMarking((await params).id);
  if (!m) notFound();
  const urls = Array.from({ length: m.pages }, (_, i) => `/api/files/submission/${m.id}?kind=answer&n=${i}`);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <Link href="/admin/submissions" className="text-sm text-muted-foreground hover:text-foreground">← Marking</Link>
          <h1 className="mt-1 text-xl font-semibold">{m.studentName} <span className="font-mono text-sm text-muted-foreground">{m.studentCode}</span></h1>
          <p className="text-sm text-muted-foreground">{m.examTitle}{m.status === "GRADED" ? " · marked (you can change it)" : ""}</p>
        </div>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_22rem]">
        <PhotoViewer urls={urls} />
        <aside className="rounded-2xl border bg-card p-5 xl:sticky xl:top-20">
          <GradeForm
            submissionId={m.id}
            total={m.examTotal}
            initialScore={m.score}
            initialFeedback={m.feedback}
            savedCorrected={m.correctedKeys}
            nextId={m.nextId}
          />
        </aside>
      </div>
    </>
  );
}
