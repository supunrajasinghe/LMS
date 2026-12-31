import "server-only";
/**
 * Who may open which stored file (spec §5), for the website's /api/files
 * routes and the app's /api/v1/files. Private files get a 5-minute signed URL.
 */
import { Types } from "mongoose";
import { batchIdsOf } from "@/lib/audience";
import { hasActiveCard } from "@/lib/cards/service";
import { connectDb } from "@/lib/db/mongoose";
import { canAccessExam, isId, loadExam, type Viewer } from "@/lib/exams/service";
import { storage } from "@/lib/storage";
import { Material } from "@/models/Material";
import { Payment } from "@/models/Payment";
import { Submission } from "@/models/Submission";

export class FileError extends Error {
  constructor(
    public readonly status: 401 | 403 | 404,
    message: string,
  ) {
    super(message);
  }
}

export type OpenFile = { url: string; key: string; fileName: string | null };
/** `q`: a question's picture. `kind` and `n`: a page of an answer. */
export type FileQuery = { q?: string | null; kind?: string | null; n?: string | null };
type Opener = (id: string, viewer: Viewer | null, query: FileQuery) => Promise<OpenFile>;

const notFound = () => new FileError(404, "Not found");

function signedIn(viewer: Viewer | null): Viewer {
  if (!viewer) throw new FileError(401, "Not signed in");
  return viewer;
}

async function signed(key: string | null | undefined, fileName: string | null = null): Promise<OpenFile> {
  if (!key) throw notFound();
  return { url: await storage().signedGetUrl("private", key, { downloadName: fileName ?? undefined }), key, fileName };
}

/** The paid-content gate. Free files are open to everyone. */
const material: Opener = async (id, viewer) => {
  await connectDb();
  const m = await Material.findById(id).lean();
  if (!m?.r2Key) throw notFound();
  if (m.visibility === "PUBLIC") {
    if (!m.isPublished) throw notFound();
    return { url: storage().publicUrl(m.r2Key), key: m.r2Key, fileName: m.fileName ?? null };
  }
  if (!viewer) throw new FileError(401, "Log in to open this file");
  if (viewer.role !== "ADMIN" && m.visibility === "STUDENTS") {
    // A tute for other students is not theirs to know about.
    if (!m.isPublished || !(m.studentIds ?? []).some((s) => String(s) === viewer.id)) throw notFound();
    return signed(m.r2Key, m.fileName);
  }
  const allowed =
    viewer.role === "ADMIN" || (viewer.role === "STUDENT" && m.isPublished && (await hasActiveCard(viewer.id, batchIdsOf(m), m.month ?? "")));
  if (!allowed) throw new FileError(403, "Forbidden: no active card for this month");
  return signed(m.r2Key, m.fileName);
};

/** The essay paper, or ?q=<n> for a question's picture. */
const exam: Opener = async (id, viewer, { q }) => {
  const user = signedIn(viewer);
  const paper = await loadExam(id);
  if (!paper) throw notFound();
  if (!(await canAccessExam(user, paper))) throw new FileError(403, "Forbidden");
  return q != null ? signed(paper.questions[Number(q)]?.questionImageR2Key) : signed(paper.paperR2Key, paper.paperFileName);
};

/** Answer pages (?kind=answer) and marked pages (?kind=corrected): their student, or a teacher. */
const submission: Opener = async (id, viewer, { kind, n }) => {
  const user = signedIn(viewer);
  await connectDb();
  const sub = await Submission.findById(id, { studentId: 1, essayImageR2Keys: 1, correctedImageR2Keys: 1 }).lean();
  if (!sub) throw notFound();
  ownerOrTeacher(user, sub.studentId);
  return signed((kind === "corrected" ? sub.correctedImageR2Keys : sub.essayImageR2Keys)?.[Number(n ?? 0)]);
};

/** A bank slip: the student who sent it, or a teacher. */
const slip: Opener = async (id, viewer) => {
  const user = signedIn(viewer);
  await connectDb();
  const p = await Payment.findById(id, { studentId: 1, slipR2Key: 1 }).lean();
  if (!p?.slipR2Key) throw notFound();
  ownerOrTeacher(user, p.studentId);
  return signed(p.slipR2Key);
};

function ownerOrTeacher(user: Viewer, studentId: Types.ObjectId) {
  if (user.role !== "ADMIN" && String(studentId) !== user.id) throw new FileError(403, "Forbidden");
}

const OPENERS = { material, exam, submission, slip };
export type FileKind = keyof typeof OPENERS;
export const isFileKind = (v: string): v is FileKind => Object.hasOwn(OPENERS, v);

export async function openFile(kind: FileKind, id: string, viewer: Viewer | null, query: FileQuery = {}): Promise<OpenFile> {
  if (!isId(id)) throw notFound();
  return OPENERS[kind](id, viewer, query);
}
