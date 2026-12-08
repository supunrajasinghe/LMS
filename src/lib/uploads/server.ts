import "server-only";
import { randomUUID } from "node:crypto";
import { storage, type Bucket, type ObjectInfo } from "@/lib/storage";
import { bucketFor, EXT, INTENTS, prefixFor, safeFileName, type UploadIntent } from "./intents";

export class UploadError extends Error {}

export function newKey(intent: UploadIntent, userId: string, contentType: string, fileName: string): string {
  const ext = EXT[contentType] ?? "bin";
  if (intent !== "material" && intent !== "exam-paper") return `${prefixFor(intent, userId)}${randomUUID()}.${ext}`;
  const base = safeFileName(fileName.replace(/\.[^.]+$/, ""));
  return `${prefixFor(intent, userId)}${randomUUID()}/${base}.${ext}`;
}

/**
 * Checks an uploaded key before saving a record that points at it: right
 * prefix (and owner), object exists, type and size within the intent's
 * limits. An oversize or wrong-type object is deleted.
 */
export async function verifyUpload(
  intent: UploadIntent,
  userId: string,
  key: string,
  visibility?: string,
): Promise<ObjectInfo & { bucket: Bucket }> {
  const rule = INTENTS[intent];
  if (typeof key !== "string" || !key.startsWith(prefixFor(intent, userId)) || key.includes("..")) {
    throw new UploadError("That upload does not belong to you.");
  }
  const bucket = bucketFor(intent, visibility);
  const info = await storage().head(bucket, key);
  if (!info) throw new UploadError("The upload did not finish. Please upload the file again.");
  if (info.size > rule.maxBytes || (info.contentType && !rule.types.includes(info.contentType))) {
    await storage().delete(bucket, key).catch(() => {});
    throw new UploadError("That file is too large or of the wrong type.");
  }
  return { ...info, bucket };
}
