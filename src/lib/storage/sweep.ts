import "server-only";
import { connectDb } from "@/lib/db/mongoose";
import { getSite } from "@/lib/settings/site";
import { Exam } from "@/models/Exam";
import { Material } from "@/models/Material";
import { Payment } from "@/models/Payment";
import { Submission } from "@/models/Submission";
import { storage, type Bucket } from "./index";

/**
 * Unused-upload sweep (plan 0001 D-23). Uploads go to storage before the form
 * that uses them is saved, so abandoned forms, refused duplicate slips and
 * replaced photos leave files nothing points at. Only files older than
 * MIN_AGE_HOURS are touched, so an upload whose form is still open is safe.
 */
export const MIN_AGE_HOURS = 24;
const MAX_DELETE_PER_RUN = 1000;

const PREFIXES: [Bucket, string][] = [
  ["private", "slips/"],
  ["private", "answers/"],
  ["private", "materials/"],
  ["private", "exams/"],
  ["private", "corrected/"],
  ["public", "materials/"],
  ["public", "site/"],
];

export type UnusedFile = { bucket: Bucket; key: string; size: number; lastModified: Date };
export type SweepReport = { scanned: number; unused: UnusedFile[]; unusedBytes: number };

/** Every key a record points at. */
async function referencedKeys(): Promise<Set<string>> {
  await connectDb();
  const [payments, materials, exams, subs, site] = await Promise.all([
    Payment.find({ slipR2Key: { $type: "string" } }, { slipR2Key: 1 }).lean(),
    Material.find({ r2Key: { $type: "string" } }, { r2Key: 1 }).lean(),
    Exam.find({}, { paperR2Key: 1, "questions.questionImageR2Key": 1 }).lean(),
    Submission.find({}, { essayImageR2Keys: 1, correctedImageR2Keys: 1 }).lean(),
    getSite(),
  ]);
  const keys = new Set<string>();
  const add = (k?: string | null) => k && keys.add(k);
  payments.forEach((p) => add(p.slipR2Key));
  materials.forEach((m) => add(m.r2Key));
  exams.forEach((e) => {
    add(e.paperR2Key);
    e.questions?.forEach((q) => add(q.questionImageR2Key));
  });
  add(site.teacher.photoKey);
  subs.forEach((s) => {
    s.essayImageR2Keys?.forEach(add);
    s.correctedImageR2Keys?.forEach(add);
  });
  return keys;
}

export async function findUnused(now = new Date()): Promise<SweepReport> {
  const used = await referencedKeys();
  const cutoff = now.getTime() - MIN_AGE_HOURS * 3600_000;
  const driver = storage();
  const unused: UnusedFile[] = [];
  let scanned = 0;
  for (const [bucket, prefix] of PREFIXES) {
    for await (const o of driver.list(bucket, prefix)) {
      scanned += 1;
      if (!used.has(o.key) && o.lastModified.getTime() < cutoff) unused.push({ bucket, ...o });
    }
  }
  unused.sort((a, b) => a.lastModified.getTime() - b.lastModified.getTime());
  return { scanned, unused, unusedBytes: unused.reduce((n, f) => n + f.size, 0) };
}

/** Deletes what findUnused() finds right now (re-checked, never from a stale list). */
export async function deleteUnused(): Promise<{ deleted: number; bytes: number; more: boolean }> {
  const { unused } = await findUnused();
  const batch = unused.slice(0, MAX_DELETE_PER_RUN);
  const driver = storage();
  let bytes = 0;
  for (const f of batch) {
    await driver.delete(f.bucket, f.key);
    bytes += f.size;
  }
  return { deleted: batch.length, bytes, more: unused.length > batch.length };
}
