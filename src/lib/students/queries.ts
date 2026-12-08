import "server-only";
import { getDb } from "@/lib/db/mongo";

export type StudentRow = {
  id: string;
  name: string;
  studentCode: string | null;
  phoneNumber: string | null;
  email: string;
  school: string | null;
  district: string | null;
  examYear: string | null;
  createdAt: Date;
};

type AuthUserDoc = Omit<StudentRow, "id"> & { _id: unknown; role?: string };

export async function countStudents(): Promise<number> {
  return getDb().collection("auth_user").countDocuments({ role: "STUDENT" });
}

export async function listStudents({ q, limit = 50 }: { q?: string; limit?: number } = {}): Promise<StudentRow[]> {
  const filter: Record<string, unknown> = { role: "STUDENT" };
  const term = q?.trim();
  if (term) {
    const rx = { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 60), $options: "i" };
    const digits = term.replace(/\D/g, "");
    filter.$or = [
      { name: rx },
      { email: rx },
      { studentCode: rx },
      ...(digits.length >= 4 ? [{ phoneNumber: { $regex: digits.replace(/^0/, "") } }] : []),
    ];
  }
  const docs = await getDb()
    .collection<AuthUserDoc>("auth_user")
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
  return docs.map(({ _id, ...d }) => ({
    id: String(_id),
    name: d.name,
    studentCode: d.studentCode ?? null,
    phoneNumber: d.phoneNumber ?? null,
    email: d.email,
    school: d.school ?? null,
    district: d.district ?? null,
    examYear: d.examYear ?? null,
    createdAt: d.createdAt,
  }));
}
