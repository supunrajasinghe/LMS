import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { formatMobile, isPlaceholderEmail } from "@/lib/auth/fields";
import type { StudentRow } from "@/lib/students/queries";
import { dateLabel } from "@/lib/i18n/admin";
import { getTr } from "@/lib/i18n/server";

export async function StudentsTable({ students, empty }: { students: StudentRow[]; empty?: string }) {
  const tr = await getTr();
  if (students.length === 0) {
    return <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">{empty ?? tr("No students yet.")}</p>;
  }
  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      {/* Phones and tablets: stacked rows */}
      <ul className="divide-y xl:hidden">
        {students.map((s) => (
          <li key={s.id}>
            <Link href={`/admin/students/${s.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
              <span className="min-w-0 flex-1">
                <span className="block font-medium leading-snug">{s.name}</span>
                <span className="block text-sm text-muted-foreground">{[s.studentCode, s.school, s.examYear].filter(Boolean).join(" · ")}</span>
                <span className="block text-sm text-muted-foreground">{formatMobile(s.phoneNumber)}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {/* Desktop: table */}
      <table className="hidden w-full text-sm xl:table">
        <thead className="bg-muted/60 text-left text-sm text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">{tr("Student")}</th>
            <th className="px-4 py-3 font-medium">{tr("Code")}</th>
            <th className="px-4 py-3 font-medium">{tr("Mobile")}</th>
            <th className="px-4 py-3 font-medium">{tr("School")}</th>
            <th className="px-4 py-3 font-medium">{tr("District")}</th>
            <th className="px-4 py-3 font-medium">{tr("A/L")}</th>
            <th className="px-4 py-3 font-medium">{tr("Joined")}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {students.map((s) => (
            <tr key={s.id} className="hover:bg-muted/40">
              <td className="px-4 py-3">
                <Link href={`/admin/students/${s.id}`} className="font-medium hover:underline">{s.name}</Link>
                {!isPlaceholderEmail(s.email) && <p className="text-xs text-muted-foreground">{s.email}</p>}
              </td>
              <td className="whitespace-nowrap px-4 py-3">{s.studentCode ?? "—"}</td>
              <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatMobile(s.phoneNumber) || "—"}</td>
              <td className="px-4 py-3">{s.school ?? "—"}</td>
              <td className="px-4 py-3">{s.district ?? "—"}</td>
              <td className="px-4 py-3">{s.examYear ?? "—"}</td>
              <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{dateLabel(s.createdAt, tr.lang)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
