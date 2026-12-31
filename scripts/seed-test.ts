/**
 * A school full of test data for local development: 24 students, five months
 * of lessons and tutes, papers in every state a student or the teacher can
 * meet, marks, payments and announcements. Run it again any time: it starts
 * its own records over with today's dates and leaves everything else alone.
 *
 *   npm run seed:demo && npm run seed:users && npm run seed:test
 *
 * All test students, 077 000 0301 to 0324, log in with the sample student's
 * password. Local database only.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { config, parse } from "dotenv";
config({ path: ".env.local" });
config();

import mongoose, { Types } from "mongoose";
import type { Db } from "mongodb";
import { normalizeSriLankaMobile, placeholderEmailFor } from "../src/lib/auth/fields";
import { nextStudentCode } from "../src/lib/auth/studentCode";
import { gradeSheet, questionLine, sheetTotal, type SheetAnswer, type SheetQuestion, type WrittenMark } from "../src/lib/exams/sheet";
import { addMonths, colomboDate, currentMonth, formatLkr, monthLabel } from "../src/lib/months";
import { Announcement } from "../src/models/Announcement";
import { Batch } from "../src/models/Batch";
import { Exam } from "../src/models/Exam";
import { Material } from "../src/models/Material";
import { Payment } from "../src/models/Payment";
import { StudentCard } from "../src/models/StudentCard";
import { Submission } from "../src/models/Submission";
import { CONSTITUTIONS, ESSAY_QUESTIONS, FEEDBACK, MONTHLY_SI, NOTES, STUDENTS, THINKERS, WORLD, WRITTEN, type Q } from "./test-data/content";
import { answerPage, branchesPicture, put, slip, withPdf } from "./test-data/files";

const NOW = Date.now();
const DAY = 86400_000;
const at = (days: number) => new Date(NOW + days * DAY);
/** 8.00 am (or another hour) in Colombo, some days from today. */
const clock = (days: number, hour = 8) => new Date(`${colomboDate(at(days))}T${String(hour).padStart(2, "0")}:00:00+05:30`);
/** The same name always gives the same id, so a second run replaces instead of adding. */
const id = (name: string) => new Types.ObjectId(createHash("md5").update(`seed-test:${name}`).digest("hex").slice(0, 24));
/** 0–1, fixed for a name. */
const chance = (name: string) => createHash("md5").update(name).digest().readUInt32BE(0) / 2 ** 32;
const pick = <T>(list: T[], name: string) => list[Math.floor(chance(name) * list.length)];

const samples = parse(readFileSync(".env.example"));
const env = (k: string) => process.env[k] || samples[k] || "";

type Student = { _id: Types.ObjectId; code: string; name: string; ability: number };

/** Copies a record in with its own dates (Mongoose would stamp today's). */
async function save(model: mongoose.Model<never>, docs: Record<string, unknown>[]) {
  if (!docs.length) return;
  await model.bulkWrite(
    docs.map((d) => ({ replaceOne: { filter: { _id: d._id }, replacement: { createdAt: at(0), updatedAt: at(0), ...d }, upsert: true } })) as never,
    { timestamps: false } as never,
  );
}

async function students(db: Db, passwordHash: string): Promise<Student[]> {
  const out: Student[] = [];
  for (const [i, [name, school, district, examYear]] of STUDENTS.entries()) {
    const phoneNumber = `+9477000${String(301 + i).padStart(4, "0")}`;
    const users = db.collection("auth_user");
    let user = await users.findOne({ phoneNumber });
    if (!user) {
      const created = at(-120 + i * 3);
      const doc = { _id: id(`student ${i}`), name, email: placeholderEmailFor(phoneNumber), emailVerified: false, createdAt: created, updatedAt: created, role: "STUDENT", phoneNumber, phoneVerifiedAt: created, school, district, examYear, studentCode: await nextStudentCode(db, examYear) };
      await users.insertOne(doc);
      user = doc;
    }
    await db.collection("auth_account").updateOne(
      { userId: user._id, providerId: "credential" },
      { $set: { password: passwordHash, updatedAt: new Date() }, $setOnInsert: { accountId: String(user._id), createdAt: new Date() } },
      { upsert: true },
    );
    out.push({ _id: user._id as Types.ObjectId, code: String(user.studentCode), name, ability: 0.4 + chance(name) * 0.55 });
  }
  return out;
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (.env.local)");
  if (process.env.NODE_ENV === "production" || !/127\.0\.0\.1|localhost/.test(uri)) throw new Error("Test data is for a local database only.");
  if (process.env.R2_ACCOUNT_ID && process.env.STORAGE_DRIVER !== "local") throw new Error("R2 is set: test files would not be found. Set STORAGE_DRIVER=local.");
  await mongoose.connect(uri);
  const db = mongoose.connection.db as unknown as Db;

  const user = (mobile: string) => db.collection("auth_user").findOne({ phoneNumber: normalizeSriLankaMobile(mobile) });
  const [teacher, demoUser] = [await user(env("SEED_ADMIN_MOBILE")), await user(env("SEED_STUDENT_MOBILE"))];
  if (!teacher || !demoUser) throw new Error("Run npm run seed:users first.");
  const account = await db.collection("auth_account").findOne({ userId: demoUser._id, providerId: "credential" });
  const demo: Student = { _id: demoUser._id as Types.ObjectId, code: String(demoUser.studentCode ?? ""), name: String(demoUser.name), ability: 0.7 };
  const others = await students(db, String(account!.password));

  const batch = async (title: string) => {
    const b = await Batch.findOne({ title }).lean();
    if (!b) throw new Error("Run npm run seed:demo first.");
    return b;
  };
  const theory = await batch("2027 A/L Political Science Theory");
  const revision = await batch("2026 A/L Revision");
  const first = await batch("2028 A/L Political Science Theory");
  const cur = currentMonth();
  const m = (n: number) => addMonths(cur, n);
  const span = [-3, -2, -1, 0, 1];

  /* ---------- payments and cards ---------- */

  type Pay = { student: Student; batch: typeof theory; month: string; method: "CASH" | "BANK_SLIP"; status: "COMPLETED" | "PENDING" | "REJECTED"; days: number; reason?: string; refund?: string };
  const pays: Pay[] = [];
  const add = (student: Student, b: typeof theory, n: number, method: Pay["method"], status: Pay["status"] = "COMPLETED", extra: Partial<Pay> = {}) =>
    pays.push({ student, batch: b, month: m(n), method, status, days: Math.min(-0.1, n * 30 - 2 + chance(`${student.name}${n}`) * 4), ...extra });

  for (const n of [-3, -2, -1]) add(demo, theory, n, n === -2 ? "CASH" : "BANK_SLIP");
  add(demo, theory, 0, "BANK_SLIP", "COMPLETED", { days: -4 });
  add(demo, theory, 1, "BANK_SLIP", "COMPLETED", { days: -1 });
  add(demo, revision, 0, "BANK_SLIP", "PENDING", { days: -0.2 });
  add(demo, revision, -1, "BANK_SLIP", "REJECTED", { days: -28, reason: "The amount on the slip is not readable. Please take the photo again." });
  for (const [i, s] of others.entries()) {
    const b = STUDENTS[i][3] === "2028" ? first : theory;
    for (const n of span) {
      const r = chance(`pays ${s.name} ${n}`);
      if (n === 1 ? r < 0.35 : n < 0 ? r < 0.88 : r < 0.7) add(s, b, n, r < 0.4 ? "CASH" : "BANK_SLIP");
      else if (n === 0 && r < 0.92) add(s, b, 0, "BANK_SLIP", "PENDING", { days: -r * 2 });
    }
    if (i % 6 === 0) add(s, revision, 0, "CASH");
  }
  pays.push({ student: others[2], batch: revision, month: m(-1), method: "BANK_SLIP", status: "COMPLETED", days: -20, refund: "Paid twice by mistake." });

  const payments: Record<string, unknown>[] = [];
  for (const p of pays) {
    const name = `${p.student._id} ${p.batch._id} ${p.month}`;
    const paid = at(p.days);
    let slipR2Key: string | undefined;
    if (p.method === "BANK_SLIP") {
      slipR2Key = `slips/${p.student._id}/${id(`slip ${name}`)}.jpg`;
      await put("private", slipR2Key, await slip(p.student.code, formatLkr(p.batch.monthlyFee), paid.toISOString().slice(0, 10)), "image/jpeg");
    }
    const key = { studentId: p.student._id, batchId: p.batch._id, month: p.month };
    const _id = id(`payment ${name}`);
    const taken = await StudentCard.findOne(key).lean();
    // A card that isn't ours (made by hand while trying things out) stays as it is.
    if (taken && !taken.paymentId?.equals(_id)) continue;
    payments.push({
      _id, ...key, amount: p.batch.monthlyFee, method: p.method, status: p.status, createdAt: paid, updatedAt: paid,
      ...(slipR2Key ? { slipR2Key } : {}),
      ...(p.status === "PENDING" ? {} : { verifiedBy: teacher._id, verifiedAt: new Date(paid.getTime() + 3 * 3600_000) }),
      ...(p.reason ? { rejectionReason: p.reason } : {}),
      ...(p.refund ? { refundedAt: at(p.days + 2), refundedBy: teacher._id, refundNote: p.refund } : {}),
    });
    if (p.status === "REJECTED") continue;
    await StudentCard.replaceOne(
      key,
      { ...key, status: p.refund ? "EXPIRED" : p.status === "PENDING" ? "PENDING" : "ACTIVE", paymentId: _id, ...(p.status === "COMPLETED" ? { activatedAt: paid } : {}), ...(p.refund ? { revokedAt: at(p.days + 2), revokedBy: teacher._id, revokeNote: `Refunded: ${p.refund}` } : {}) },
      { upsert: true },
    );
  }
  await save(Payment as never, payments);

  /* ---------- tutes, papers and lessons ---------- */

  const topics = [NOTES.state, NOTES.constitution, NOTES.government, NOTES.statesi, NOTES.world];
  const materials: Record<string, unknown>[] = [];
  let paperKey = "";
  await withPdf(async (pdf) => {
    for (const b of [theory, first, revision]) {
      for (const [i, n] of span.entries()) {
        const topic = topics[(i + (b === first ? 2 : 0)) % topics.length];
        const base = { batchId: b._id, month: m(n), visibility: "PAID", isPublished: true, description: "" };
        const doc = async (type: string, title: string, sections: { heading: string; lines: string[] }[], order: number) => {
          const _id = id(`${type} ${b.title} ${n}`);
          const r2Key = `materials/${_id}.pdf`;
          const fileSize = await put("private", r2Key, await pdf(title, `${b.title} · ${monthLabel(m(n))}`, sections), "application/pdf");
          materials.push({ _id, ...base, type, title, r2Key, fileName: `${title}.pdf`, fileSize, contentType: "application/pdf", createdAt: at(n * 30 - 3 + order) });
        };
        await doc("TUTE", `${topic.title} — tute ${i + 1}`, [{ heading: topic.title, lines: topic.points }, { heading: "Write in your own words", lines: topic.points.map((p) => p.split(/[:.]/)[0] + "?") }], 0);
        await doc("MODEL_PAPER", `Practice paper ${i + 1}`, [{ heading: "Part A", lines: ESSAY_QUESTIONS }], 1);
        materials.push({ _id: id(`VIDEO ${b.title} ${n}`), ...base, type: "VIDEO", title: `Lesson ${i + 1}: ${topic.title}`, description: "Watch this before you open the tute.", videoUrl: "https://www.youtube.com/watch?v=M7lc1UVf-VE", createdAt: at(n * 30 - 4) });
      }
    }
    // One tute for two batches, and a tute and a lesson for a few students (D-49).
    const extra = async (name: string, topic: (typeof topics)[number], who: Record<string, unknown>) => {
      const _id = id(name);
      const r2Key = `materials/${_id}.pdf`;
      const fileSize = await put("private", r2Key, await pdf(name, "Tute", [{ heading: topic.title, lines: topic.points }]), "application/pdf");
      materials.push({ _id, ...who, isPublished: true, description: "", type: "TUTE", title: name, r2Key, fileName: `${name}.pdf`, fileSize, contentType: "application/pdf", createdAt: at(-1) });
    };
    const few = { visibility: "STUDENTS", studentIds: [demo, ...others.slice(0, 5)].map((s) => s._id) };
    await extra("Exam tips for Theory and Revision", NOTES.government, { visibility: "PAID", batchId: theory._id, batchIds: [theory._id, revision._id], month: m(0) });
    await extra("Extra notes — chosen students", NOTES.constitution, few);
    materials.push({ _id: id("VIDEO chosen"), ...few, isPublished: true, type: "VIDEO", title: "Extra lesson — chosen students", description: "Watch this again before the term test.", videoUrl: "https://www.youtube.com/watch?v=M7lc1UVf-VE", createdAt: at(-1) });
    // The free demo materials point at files that were never made.
    for (const free of await Material.find({ visibility: "PUBLIC", r2Key: /^public\// }).lean()) {
      const topic = /[\u0D80-\u0DFF]/.test(free.title) ? NOTES.statesi : pick(Object.values(NOTES), free.title);
      const fileSize = await put("public", free.r2Key!, await pdf(free.title, "Free material", [{ heading: topic.title, lines: topic.points }, { heading: "Questions", lines: ESSAY_QUESTIONS }]), "application/pdf");
      await Material.updateOne({ _id: free._id }, { $set: { fileSize, contentType: "application/pdf", fileName: `${free.title}.pdf` } });
    }
    paperKey = `exams/${id("essay paper")}.pdf`;
    await put("private", paperKey, await pdf("Political Science — Paper II", "Answer two questions. 2 hours.", [{ heading: "Questions", lines: ESSAY_QUESTIONS }]), "application/pdf");
  });
  await save(Material as never, materials);

  /* ---------- papers ---------- */

  const pictureKey = `exams/${id("branches")}.jpg`;
  await put("private", pictureKey, await branchesPicture(), "image/jpeg");
  const questions = (list: Q[]) =>
    list.map((q) => ({
      questionText: q.text,
      options: q.options ?? [],
      kind: q.right === undefined ? "WRITTEN" : Array.isArray(q.right) ? "MULTI" : "SINGLE",
      ...(typeof q.right === "number" ? { correctOptionIndex: q.right } : Array.isArray(q.right) ? { correctOptions: q.right } : {}),
      marks: q.marks ?? 1,
      explanation: q.why,
      ...(q.picture ? { questionImageR2Key: pictureKey } : {}),
    }));
  const single = (name: string, count: number): SheetQuestion[] => Array.from({ length: count }, (_, i) => ({ kind: "SINGLE", optionCount: 5, marks: 1, correct: [Math.floor(chance(`${name}${i}`) * 5)], modelAnswer: "" }));
  const multi = (count: number): SheetQuestion[] => Array.from({ length: count }, (_, i) => ({ kind: "MULTI", optionCount: 5, marks: 2, correct: [i % 5, (i + 2) % 5].sort(), modelAnswer: "" }));
  const written = (marks: number, space: "SHORT" | "MEDIUM" | "LONG"): SheetQuestion => ({ kind: "WRITTEN", optionCount: 0, marks, correct: [], modelAnswer: "Name the idea, explain it, give a Sri Lankan example.", space });
  const layout = (name: string) => ({
    sheet: [...single(name, 20), ...multi(3), written(4, "SHORT"), written(10, "LONG")],
    sheetSections: [{ title: "Part I", start: 0 }, { title: "Part II — choose all", start: 20 }, { title: "Part III — written", start: 23 }],
  });

  type Paper = Record<string, unknown> & { _id: Types.ObjectId; type: "MCQ" | "SHEET" | "ESSAY"; title: string; batchId?: Types.ObjectId; batchIds?: Types.ObjectId[]; studentIds?: Types.ObjectId[]; month?: string; closesAt?: Date };
  const paper = (title: string, type: Paper["type"], where: { batch: typeof theory; n: number } | null, age: number, rest: Record<string, unknown>): Paper => ({
    _id: id(`exam ${title}`), title, type, instructions: "", durationMinutes: 30, questions: [], sheet: [], sheetSections: [], isPublished: true,
    ...(where ? { visibility: "PAID", batchId: where.batch._id, batchIds: [where.batch._id], month: m(where.n) } : { visibility: "PUBLIC" }),
    createdAt: at(-age), updatedAt: at(-age), ...rest,
  });
  const T = (n: number) => ({ batch: theory, n });
  const essay = { durationMinutes: 120, totalMarks: 50, paperR2Key: paperKey, paperFileName: "Paper II.pdf", instructions: "Answer two questions. Write your name and student code on every page." };
  const papers: Paper[] = [
    paper("Constitutions of Sri Lanka — unit test", "MCQ", T(-1), 32, { questions: questions(CONSTITUTIONS), durationMinutes: 25 }),
    paper("මාසික පරීක්ෂණය — රාජ්‍යය", "MCQ", T(0), 4, { questions: questions(MONTHLY_SI), durationMinutes: 20, instructions: "සියලුම ප්‍රශ්නවලට පිළිතුරු සපයන්න." }),
    paper("Free quiz — political thinkers", "MCQ", null, 10, { questions: questions(THINKERS), durationMinutes: 15 }),
    paper("Free quiz — the United Nations", "MCQ", null, 40, { questions: questions(WORLD), durationMinutes: 10 }),
    paper("International relations — weekly test", "MCQ", T(1), 1, { questions: questions([...WORLD, ...THINKERS.slice(0, 5)]), durationMinutes: 20 }),
    paper("Term test, Paper I — answer sheet", "SHEET", T(0), 3, { ...layout("term"), durationMinutes: 90, opensAt: clock(-1), closesAt: clock(7, 20), instructions: "The question paper was sent by email. Mark your answers here." }),
    paper("Weekend paper 12 — answer sheet", "SHEET", T(0), 2, { ...layout("w12"), durationMinutes: 60, opensAt: clock(-1), closesAt: clock(2, 20) }),
    paper("Weekend paper 13 — answer sheet", "SHEET", T(1), 1, { ...layout("w13"), durationMinutes: 60, opensAt: clock(3), closesAt: clock(5, 20) }),
    paper("November paper — answer sheet".replace("November", monthLabel(m(-1)).split(" ")[0]), "SHEET", T(-1), 35, { ...layout("nov"), durationMinutes: 90, opensAt: clock(-31), closesAt: clock(-29, 20) }),
    paper("Weekend paper 11 — answer sheet", "SHEET", T(0), 9, { ...layout("w11"), durationMinutes: 60, opensAt: clock(-8), closesAt: clock(-6, 20) }),
    paper("Essay: the separation of powers", "ESSAY", T(0), 3, essay),
    paper("Essay: the presidency, 1972 and 1978", "ESSAY", T(-1), 20, essay),
    paper("Essay: provincial councils", "ESSAY", T(-2), 55, essay),
    paper("Revision paper 04", "MCQ", { batch: revision, n: 0 }, 6, { questions: questions([...CONSTITUTIONS.slice(0, 8), ...THINKERS]), durationMinutes: 30 }),
    paper("Unit 1 — political thinkers", "MCQ", { batch: first, n: 0 }, 8, { questions: questions(THINKERS), durationMinutes: 15 }),
    paper("Essay: what is a state?", "ESSAY", { batch: first, n: -1 }, 28, essay),
    paper("Model paper for Theory and Revision", "MCQ", T(0), 1, { batchIds: [theory._id, revision._id], questions: questions(CONSTITUTIONS), durationMinutes: 25 }),
    paper("Extra practice — chosen students", "MCQ", null, 1, { visibility: "STUDENTS", studentIds: [demo, ...others.slice(0, 5)].map((s) => s._id), questions: questions(THINKERS), durationMinutes: 15 }),
  ];
  const linesFor = (p: Paper) => (p.type === "MCQ" ? (p.questions as Parameters<typeof questionLine>[0][]).map(questionLine) : (p.sheet as SheetQuestion[]));
  for (const p of papers) if (p.type !== "ESSAY") p.totalMarks = sheetTotal(linesFor(p));
  await save(Exam as never, papers);

  /* ---------- who sat what ---------- */

  const TITLE = (start: string) => papers.find((p) => p.title.startsWith(start))!._id;
  /** The sample student: done, waiting and marked papers; everything else is still to do, upcoming or missed. */
  const demoState = new Map<string, "SENT" | "MARKED">([
    [String(TITLE("Constitutions")), "MARKED"],
    [String(TITLE("Free quiz — the United")), "MARKED"],
    [String(TITLE("Weekend paper 12")), "SENT"],
    [String(papers[8]._id), "MARKED"],
    [String(TITLE("Essay: the presidency")), "SENT"],
    [String(TITLE("Essay: provincial")), "MARKED"],
  ]);
  const cards = await StudentCard.find({ studentId: { $in: [demo, ...others].map((s) => s._id) }, status: "ACTIVE" }).lean();
  const has = new Set(cards.map((c) => `${c.studentId} ${c.batchId} ${c.month}`));

  const answersOf = (lines: SheetQuestion[], s: Student, p: Paper): SheetAnswer[] =>
    lines.flatMap((q, questionIndex) => {
      const luck = chance(`${s.name} ${p.title} ${questionIndex}`);
      if (luck > 0.97) return [];
      if (q.kind === "WRITTEN") return [{ questionIndex, selected: [], text: pick(WRITTEN, `${s.name} ${questionIndex}`) }];
      const wrong = [(q.correct[0] + 1 + Math.floor(luck * 10)) % q.optionCount];
      return [{ questionIndex, selected: luck < s.ability ? q.correct : wrong.some((o) => q.correct.includes(o)) && q.kind === "SINGLE" ? [(q.correct[0] + 1) % q.optionCount] : wrong, text: "" }];
    });

  const subs: Record<string, unknown>[] = [];
  for (const p of papers) {
    if (p.opensAt && (p.opensAt as Date).getTime() > NOW) continue;
    for (const s of [demo, ...others]) {
      const open = p.studentIds ? p.studentIds.some((x) => x.equals(s._id)) : !p.batchId || p.batchIds!.some((b) => has.has(`${s._id} ${b} ${p.month}`));
      const wants = s === demo ? demoState.get(String(p._id)) : chance(`sits ${s.name} ${p.title}`) < 0.78 ? (chance(`marked ${s.name} ${p.title}`) < 0.65 ? "MARKED" : "SENT") : undefined;
      if (!open || !wants) continue;
      const until = p.closesAt ? Math.min(NOW, p.closesAt.getTime()) : NOW;
      const from = ((p.opensAt ?? p.createdAt) as Date).getTime();
      const submittedAt = new Date(from + (until - from) * (0.15 + 0.75 * chance(`when ${s.name} ${p.title}`)));
      const gradedAt = new Date(Math.min(NOW, submittedAt.getTime() + DAY));
      const byTeacher = { teacherFeedback: pick(FEEDBACK, `${s.name}${p.title}`), gradedBy: teacher._id, gradedAt };
      const base = { _id: id(`sub ${s._id} ${p.title}`), examId: p._id, studentId: s._id, submittedAt, totalMarks: p.totalMarks, createdAt: submittedAt, updatedAt: wants === "MARKED" ? gradedAt : submittedAt };
      if (p.type === "ESSAY") {
        const pages: string[] = [];
        for (const n of [0, 1]) pages.push(`answers/${s._id}/${id(`page ${s._id} ${p.title} ${n}`)}.jpg`);
        const checked = wants === "MARKED" ? [`corrected/${id(`marked ${s._id} ${p.title}`)}.jpg`] : [];
        for (const [n, key] of pages.entries()) await put("private", key, await answerPage(n, false), "image/jpeg");
        for (const key of checked) await put("private", key, await answerPage(0, true), "image/jpeg");
        subs.push({ ...base, status: wants === "MARKED" ? "GRADED" : "SUBMITTED", essayImageR2Keys: pages, correctedImageR2Keys: checked, ...(wants === "MARKED" ? { ...byTeacher, score: Math.round(50 * (s.ability - 0.08 + 0.1 * chance(p.title + s.name))) } : {}) });
        continue;
      }
      const lines = linesFor(p);
      const sheetAnswers = answersOf(lines, s, p);
      const writtenMarks: WrittenMark[] = wants === "MARKED" ? sheetAnswers.flatMap((a) => (lines[a.questionIndex].kind === "WRITTEN" ? [{ questionIndex: a.questionIndex, marks: Math.round(lines[a.questionIndex].marks * s.ability * 2) / 2 }] : [])) : [];
      const r = gradeSheet(lines, sheetAnswers, writtenMarks);
      const startedAt = new Date(submittedAt.getTime() - Number(p.durationMinutes) * 40_000);
      subs.push({
        ...base, startedAt, deadlineAt: new Date(startedAt.getTime() + Number(p.durationMinutes) * 60_000), sheetAnswers, writtenMarks, needsMarking: r.needsMarking,
        status: r.complete ? "GRADED" : "SUBMITTED",
        ...(r.complete ? { score: r.score, gradedAt } : {}),
        ...(writtenMarks.length ? byTeacher : {}),
      });
    }
  }
  // Start these papers over: attempts made while trying the app go too.
  await Submission.deleteMany({ examId: { $in: papers.map((p) => p._id) } });
  await save(Submission as never, subs);

  /* ---------- announcements ---------- */

  const post = (title: string, body: string, days: number, batchId: Types.ObjectId | null = null) => ({ _id: id(`post ${title}`), title, body, batchId, expiresAt: at(30), createdBy: teacher._id, sms: { requested: false, recipients: 0, sent: 0, failed: 0 }, createdAt: at(days), updatedAt: at(days) });
  await save(Announcement as never, [
    post("Term test this week", "The question paper is in your email. Open the answer sheet in Exams, and hand it in before it closes.", -0.5, theory._id),
    post("සෙනසුරාදා පන්තිය", "මේ සෙනසුරාදා පන්තිය පෙ.ව. 8.00 ට ආරම්භ වේ. ටියුට් එක රැගෙන එන්න.", -2),
  ]);

  const waiting = subs.filter((s) => s.status === "SUBMITTED").length;
  console.log(`Students ${others.length} · payments ${payments.length} · lessons and tutes ${materials.length} · papers ${papers.length} · answers ${subs.length} (${waiting} to mark)`);
  console.log(`Best account to look around with: the sample student (${demo.name}, ${demo.code}).`);
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
