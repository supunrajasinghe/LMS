import "server-only";
import { ObjectId } from "mongodb";
import { formatMobile } from "@/lib/auth/fields";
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

export async function listStudents({ q, ids, limit = 50 }: { q?: string; ids?: string[]; limit?: number } = {}): Promise<StudentRow[]> {
  const filter: Record<string, unknown> = { role: "STUDENT" };
  if (ids) filter._id = { $in: ids.map((id) => new ObjectId(id)) };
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

/** What a student picker shows. */
export type StudentHit = { id: string; name: string; studentCode: string | null; mobile: string; school: string | null };

export async function studentHits(filter: Parameters<typeof listStudents>[0]): Promise<StudentHit[]> {
  const rows = await listStudents(filter);
  return rows.map((s) => ({ id: s.id, name: s.name, studentCode: s.studentCode, mobile: formatMobile(s.phoneNumber), school: s.school }));
}
