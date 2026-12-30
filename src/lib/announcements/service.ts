import "server-only";
import { splitSiteName } from "@/lib/site";
import { after } from "next/server";
import { Types } from "mongoose";
import { getDb } from "@/lib/db/mongo";
import { connectDb } from "@/lib/db/mongoose";
import { addMonths, currentMonth } from "@/lib/months";
import { pushLater } from "@/lib/push/service";
import { pushText } from "@/lib/push/text";
import { getSite } from "@/lib/settings/site";
import { dailyRemaining, sendSms } from "@/lib/sms";
import { Announcement } from "@/models/Announcement";
import { Batch } from "@/models/Batch";
import { StudentCard } from "@/models/StudentCard";
import { announcementSms } from "./text";

/** Announcements (plan 0001 D-32). */
export class AnnouncementError extends Error {}

type Student = { _id: Types.ObjectId; phoneNumber?: string };

/** Who a post reaches: a batch's current students (card this month or last), or every student. */
export async function audience(batchId: string | null): Promise<Student[]> {
  await connectDb();
  const users = getDb().collection<Student & { role?: string }>("auth_user");
  if (!batchId) return users.find({ role: "STUDENT" }, { projection: { phoneNumber: 1 } }).toArray();
  const cur = currentMonth();
  const ids = await StudentCard.distinct("studentId", {
    batchId: new Types.ObjectId(batchId),
    month: { $in: [cur, addMonths(cur, -1)] },
    status: { $in: ["ACTIVE", "PENDING"] },
  });
  if (!ids.length) return [];
  return users.find({ _id: { $in: ids }, role: "STUDENT" }, { projection: { phoneNumber: 1 } }).toArray();
}

export async function audienceInfo(batchId: string | null) {
  const [people, remaining] = await Promise.all([audience(batchId), dailyRemaining()]);
  return { students: people.length, withMobile: people.filter((p) => p.phoneNumber).length, smsLeftToday: remaining };
}

export async function postAnnouncement(input: {
  title: string;
  body: string;
  batchId: string | null;
  days: number;
  sendSms: boolean;
  adminId: string;
}) {
  await connectDb();
  if (input.batchId && !(await Batch.exists({ _id: new Types.ObjectId(input.batchId) }))) {
    throw new AnnouncementError("That batch does not exist.");
  }
  const people = await audience(input.batchId);
  const phones = [...new Set(people.flatMap((p) => (p.phoneNumber ? [p.phoneNumber] : [])))];
  if (input.sendSms) {
    if (!phones.length) throw new AnnouncementError("No student in this audience has a mobile number to text.");
    // A broadcast goes to everyone or no one (D-32).
    const left = await dailyRemaining();
    if (phones.length > left) {
      throw new AnnouncementError(`That is ${phones.length} SMS but only ${left} are left today. Post it without SMS, or send it tomorrow.`);
    }
  }
  const doc = await Announcement.create({
    title: input.title,
    body: input.body,
    batchId: input.batchId ? new Types.ObjectId(input.batchId) : null,
    expiresAt: new Date(Date.now() + input.days * 86400_000),
    createdBy: new Types.ObjectId(input.adminId),
    sms: { requested: input.sendSms, recipients: input.sendSms ? phones.length : 0 },
  });
  // Free, so every post goes to the phones that have the app (D-46).
  if (people.length) pushLater(people.map((p) => p._id), pushText.announcement(input.title, input.body));
  if (input.sendSms) {
    const text = announcementSms(splitSiteName((await getSite()).name).short, input.title, input.body);
    after(() => broadcast(doc._id, phones, text));
  }
  return { id: String(doc._id), students: people.length, sms: input.sendSms ? phones.length : 0 };
}

async function broadcast(id: Types.ObjectId, phones: string[], text: string) {
  let sent = 0;
  let failed = 0;
  for (const to of phones) {
    try {
      await sendSms({ to, text, purpose: "notice" });
      sent += 1;
    } catch {
      failed += 1; // logged in sms_log by sendSms
    }
  }
  await Announcement.updateOne({ _id: id }, { $set: { "sms.sent": sent, "sms.failed": failed, "sms.finishedAt": new Date() } });
  if (failed) console.warn(`[announcement] ${String(id)}: ${failed} of ${phones.length} SMS failed`);
}

export async function deleteAnnouncement(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new AnnouncementError("Not found.");
  await connectDb();
  await Announcement.deleteOne({ _id: new Types.ObjectId(id) });
}

export type AnnouncementRow = {
  id: string;
  title: string;
  body: string;
  batchTitle: string | null;
  createdAt: Date;
  expiresAt: Date;
  sms: { requested: boolean; recipients: number; sent: number; failed: number; finished: boolean };
};

async function rows(filter: Record<string, unknown>, limit: number): Promise<AnnouncementRow[]> {
  await connectDb();
  const [docs, batches] = await Promise.all([
    Announcement.find(filter).sort({ createdAt: -1 }).limit(limit).lean(),
    Batch.find({}, { title: 1 }).lean(),
  ]);
  const titles = new Map(batches.map((b) => [String(b._id), b.title]));
  return docs.map((d) => ({
    id: String(d._id),
    title: d.title,
    body: d.body,
    batchTitle: d.batchId ? (titles.get(String(d.batchId)) ?? "Deleted batch") : null,
    createdAt: d.createdAt,
    expiresAt: d.expiresAt,
    sms: {
      requested: Boolean(d.sms?.requested),
      recipients: d.sms?.recipients ?? 0,
      sent: d.sms?.sent ?? 0,
      failed: d.sms?.failed ?? 0,
      finished: Boolean(d.sms?.finishedAt),
    },
  }));
}

export function listAnnouncements(limit = 50) {
  return rows({}, limit);
}

/** What a student sees: unexpired posts for everyone or for a batch they have a recent card in. */
export async function studentAnnouncements(studentId: string): Promise<AnnouncementRow[]> {
  await connectDb();
  const cur = currentMonth();
  const batchIds = await StudentCard.distinct("batchId", {
    studentId: new Types.ObjectId(studentId),
    month: { $in: [cur, addMonths(cur, -1)] },
    status: { $in: ["ACTIVE", "PENDING"] },
  });
  return rows({ expiresAt: { $gt: new Date() }, batchId: { $in: [null, ...batchIds] } }, 10);
}
