/**
 * Signs one browser upload (presigned PUT). Body: { intent, contentType,
 * fileName, size, visibility? }. The record is saved later by a server
 * action, which calls verifyUpload() on the returned key.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, assertRole } from "@/lib/auth/session";
import { storage } from "@/lib/storage";
import { bucketFor, INTENTS } from "@/lib/uploads/intents";
import { newKey } from "@/lib/uploads/server";

const bodySchema = z.object({
  intent: z.enum(["slip", "material", "question-image", "exam-paper", "answer", "answer-pdf", "corrected", "site-image"]),
  contentType: z.string(),
  fileName: z.string().max(200).default("file"),
  size: z.number().int().positive(),
  visibility: z.enum(["PUBLIC", "PAID"]).optional(),
});

export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const { intent, contentType, fileName, size, visibility } = parsed.data;
  const rule = INTENTS[intent];

  let user;
  try {
    user = await assertRole(rule.role);
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
  if (!rule.types.includes(contentType)) {
    return NextResponse.json({ error: "This file type is not allowed." }, { status: 415 });
  }
  if (size > rule.maxBytes) {
    return NextResponse.json(
      { error: `File is too large (max ${Math.round(rule.maxBytes / 1024 / 1024)} MB).` },
      { status: 413 },
    );
  }
  const key = newKey(intent, user.id, contentType, fileName);
  const put = await storage().signedPutUrl(bucketFor(intent, visibility), key, { contentType });
  return NextResponse.json({ key, ...put });
}
