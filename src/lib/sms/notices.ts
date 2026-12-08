import "server-only";
import { after } from "next/server";
import { Types } from "mongoose";
import { getDb } from "@/lib/db/mongo";
import { getSite } from "@/lib/settings/site";
import { splitSiteName, type NoticeKind } from "@/lib/site";
import { sendSms } from "./index";

/**
 * Sends a notice SMS to a student if the owner turned that kind on (D-30).
 * Runs after the response: a failed or capped SMS is logged, never shown to
 * the teacher, and never undoes what they just did. Call from a server action.
 */
export function notifyStudent(kind: NoticeKind, studentId: string, text: (siteName: string) => string) {
  after(async () => {
    try {
      const site = await getSite();
      if (!site.notices[kind]) return;
      if (!Types.ObjectId.isValid(studentId)) return;
      const user = await getDb()
        .collection<{ _id: Types.ObjectId; phoneNumber?: string }>("auth_user")
        .findOne({ _id: new Types.ObjectId(studentId) }, { projection: { phoneNumber: 1 } });
      if (!user?.phoneNumber) return;
      await sendSms({ to: user.phoneNumber, text: text(splitSiteName(site.name).short), purpose: "notice" });
    } catch (error) {
      console.warn(`[notice] ${kind} not sent to student ${studentId}:`, error instanceof Error ? error.message : error);
    }
  });
}
