"use server";
import { assertRole } from "@/lib/auth/session";
import { formatMobile } from "@/lib/auth/fields";
import { listStudents } from "./queries";

export type StudentHit = { id: string; name: string; studentCode: string | null; mobile: string; school: string | null };

/** Cash marking search: name, email, mobile or student code. */
export async function searchStudentsAction(q: string): Promise<StudentHit[]> {
  await assertRole("ADMIN");
  if (q.trim().length < 2) return [];
  const rows = await listStudents({ q, limit: 8 });
  return rows.map((s) => ({ id: s.id, name: s.name, studentCode: s.studentCode, mobile: formatMobile(s.phoneNumber), school: s.school }));
}
