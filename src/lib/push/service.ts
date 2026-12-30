import "server-only";
import { after } from "next/server";
import { Types } from "mongoose";
import { getDb } from "@/lib/db/mongo";
import { connectDb } from "@/lib/db/mongoose";
import type { Lang } from "@/lib/i18n";
import { Device } from "@/models/Device";
import { MAX_PER_REQUEST, pushProvider, type Outgoing } from "./provider";
import type { PushMessage } from "./text";

/** Notifications to the student app (plan 0001 D-46). */

export const TOKEN_RE = /^Expo(nent)?PushToken\[[\w-]{6,100}\]$/;
const MAX_DEVICES = 5;

export async function saveDevice(input: { token: string; studentId: string; sessionId: string; lang: Lang }) {
  await connectDb();
  const studentId = new Types.ObjectId(input.studentId);
  // A phone that changes hands moves to the student who is signed in now.
  await Device.updateOne({ token: input.token }, { $set: { studentId, sessionId: new Types.ObjectId(input.sessionId), lang: input.lang } }, { upsert: true });
  const old = await Device.find({ studentId }, { _id: 1 }).sort({ updatedAt: -1 }).skip(MAX_DEVICES).lean();
  if (old.length) await Device.deleteMany({ _id: { $in: old.map((d) => d._id) } });
}

export async function removeDevice(token: string, studentId: string) {
  await connectDb();
  await Device.deleteOne({ token, studentId: new Types.ObjectId(studentId) });
}

export async function removeSessionDevices(sessionId: string) {
  await connectDb();
  await Device.deleteMany({ sessionId: new Types.ObjectId(sessionId) });
}

/** Devices of these students (null: everyone) whose sign-in still stands; the rest are forgotten. */
async function liveDevices(studentIds: Types.ObjectId[] | null) {
  await connectDb();
  const devices = await Device.find(studentIds ? { studentId: { $in: studentIds } } : {}, { token: 1, lang: 1, sessionId: 1 }).lean();
  if (!devices.length) return [];
  const sessions = await getDb()
    .collection("auth_session")
    .find({ _id: { $in: devices.map((d) => d.sessionId) }, expiresAt: { $gt: new Date() } }, { projection: { _id: 1 } })
    .toArray();
  const live = new Set(sessions.map((s) => String(s._id)));
  const dead = devices.filter((d) => !live.has(String(d.sessionId)));
  if (dead.length) await Device.deleteMany({ _id: { $in: dead.map((d) => d._id) } });
  return devices.filter((d) => live.has(String(d.sessionId)));
}

const TICKETS = "push_tickets";
type TicketDoc = { _id: string; token: string; createdAt: Date };

/** Sends to every live phone of these students. Returns how many were accepted. */
export async function sendPush(studentIds: (string | Types.ObjectId)[] | null, message: (lang: Lang) => PushMessage): Promise<number> {
  const devices = await liveDevices(studentIds && studentIds.map((id) => new Types.ObjectId(id)));
  const outgoing: Outgoing[] = devices.map((d) => ({ to: d.token, ...message(d.lang === "si" ? "si" : "en") }));
  const provider = pushProvider();
  const gone: string[] = [];
  let sent = 0;
  for (let i = 0; i < outgoing.length; i += MAX_PER_REQUEST) {
    const part = outgoing.slice(i, i + MAX_PER_REQUEST);
    try {
      const tickets = await provider.send(part);
      const kept: TicketDoc[] = [];
      tickets.forEach((t, k) => {
        if (t.ok) {
          sent += 1;
          if (t.id) kept.push({ _id: t.id, token: part[k].to, createdAt: new Date() });
        } else if (t.gone) gone.push(part[k].to);
        else console.warn(`[push] refused: ${t.error}`);
      });
      if (kept.length) await getDb().collection<TicketDoc>(TICKETS).insertMany(kept, { ordered: false });
    } catch (error) {
      console.error(`[push] ${part.length} not sent:`, error instanceof Error ? error.message : error);
    }
  }
  if (gone.length) await Device.deleteMany({ token: { $in: gone } });
  return sent;
}

/** After the response, like SMS notices: a failed notification never undoes what the teacher did. */
export function pushLater(studentIds: (string | Types.ObjectId)[] | null, message: (lang: Lang) => PushMessage) {
  after(async () => {
    try {
      await sendPush(studentIds, message);
    } catch (error) {
      console.error("[push] not sent:", error instanceof Error ? error.message : error);
    }
  });
}

const RECEIPT_AFTER_MS = 15 * 60_000;
const RECEIPT_LOST_MS = 24 * 3600_000;

/** Expo learns later that an app was removed: asks about sent tickets and forgets those phones. */
export async function checkReceipts(now = Date.now()): Promise<number> {
  const tickets = getDb().collection<TicketDoc>(TICKETS);
  await tickets.deleteMany({ createdAt: { $lt: new Date(now - RECEIPT_LOST_MS) } });
  const due = await tickets.find({ createdAt: { $lt: new Date(now - RECEIPT_AFTER_MS) } }).sort({ createdAt: 1 }).limit(1000).toArray();
  if (!due.length) return 0;
  const receipts = await pushProvider().receipts(due.map((t) => t._id));
  const gone = due.filter((t) => {
    const r = receipts.get(t._id);
    if (r && !r.ok && !r.gone) console.warn(`[push] not delivered: ${r.error}`);
    return r && !r.ok && r.gone;
  });
  await connectDb();
  if (gone.length) await Device.deleteMany({ token: { $in: gone.map((t) => t.token) } });
  await tickets.deleteMany({ _id: { $in: [...receipts.keys()] } });
  return gone.length;
}
