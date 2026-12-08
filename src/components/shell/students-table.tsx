import Link from "next/link";
import { formatMobile, isPlaceholderEmail } from "@/lib/auth/fields";
import type { StudentRow } from "@/lib/students/queries";

const dateFmt = new Intl.DateTimeFormat("en-LK", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Colombo" });

export function StudentsTable({ students, empty = "No students yet." }: { students: StudentRow[]; empty?: string }) {
  if (students.length === 0) {
    return <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      {/* Phones: stacked rows */}
      <ul className="divide-y md:hidden">
        {students.map((s) => (
          <li key={s.id} className="px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <Link href={`/admin/students/${s.id}`} className="font-medium hover:underline">{s.name}</Link>
              <span className="font-mono text-xs text-muted-foreground">{s.studentCode}</span>
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {formatMobile(s.phoneNumber)} · {s.school} · {s.examYear}
            </p>
          </li>
        ))}
      </ul>
      {/* Desktop: table */}
      <table className="hidden w-full text-sm md:table">
        <thead className="bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">Student</th>
            <th className="px-4 py-3 font-medium">Code</th>
            <th className="px-4 py-3 font-medium">Mobile</th>
            <th className="px-4 py-3 font-medium">School</th>
            <th className="px-4 py-3 font-medium">District</th>
            <th className="px-4 py-3 font-medium">A/L</th>
            <th className="px-4 py-3 font-medium">Joined</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {students.map((s) => (
            <tr key={s.id} className="hover:bg-muted/40">
              <td className="px-4 py-3">
                <Link href={`/admin/students/${s.id}`} className="font-medium hover:underline">{s.name}</Link>
                {!isPlaceholderEmail(s.email) && <p className="text-xs text-muted-foreground">{s.email}</p>}
              </td>
              <td className="px-4 py-3 font-mono text-xs">{s.studentCode ?? "—"}</td>
              <td className="px-4 py-3 tabular-nums">{formatMobile(s.phoneNumber) || "—"}</td>
              <td className="px-4 py-3">{s.school ?? "—"}</td>
              <td className="px-4 py-3">{s.district ?? "—"}</td>
              <td className="px-4 py-3">{s.examYear ?? "—"}</td>
              <td className="px-4 py-3 text-muted-foreground">{dateFmt.format(s.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
