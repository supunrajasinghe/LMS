"use client";

import { useRouter } from "next/navigation";
import { NativeSelect } from "@/components/ui/native-select";
import { useTr } from "@/lib/i18n/admin-client";

/** Only one paper's answers; opens as soon as it is chosen. */
export function ExamFilter({ exams, examId, status }: { exams: { id: string; title: string }[]; examId?: string; status: string }) {
  const tr = useTr();
  const router = useRouter();
  return (
    <NativeSelect value={examId ?? ""} aria-label={tr("Filter by exam")} onChange={(e) => router.push(`/admin/submissions?status=${status}${e.target.value ? `&exam=${e.target.value}` : ""}`)}>
      <option value="">{tr("All papers")}</option>
      {exams.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
    </NativeSelect>
  );
}
