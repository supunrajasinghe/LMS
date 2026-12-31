"use server";
import { assertRole } from "@/lib/auth/session";
import { studentHits, type StudentHit } from "./queries";

/** Student pickers (cash marking, chosen students of a paper): name, email, mobile or student code. */
export async function searchStudentsAction(q: string): Promise<StudentHit[]> {
  await assertRole("ADMIN");
  if (q.trim().length < 2) return [];
  return studentHits({ q, limit: 8 });
}
