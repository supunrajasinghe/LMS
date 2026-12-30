import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { sendExamNotices } from "@/lib/push/exam-notices";
import { checkReceipts } from "@/lib/push/service";

export const dynamic = "force-dynamic";

const hash = (s: string) => createHash("sha256").update(s).digest();

/** Called every five minutes by the server's scheduler (docs/deploy.md). Safe to call more often. */
export async function POST(req: NextRequest) {
  const secret = process.env.JOBS_SECRET;
  if (!secret) return NextResponse.json({ error: "JOBS_SECRET is not set" }, { status: 503 });
  if (!timingSafeEqual(hash(req.headers.get("authorization") ?? ""), hash(`Bearer ${secret}`))) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const notices = await sendExamNotices();
  const removed = await checkReceipts();
  return NextResponse.json({ ok: true, ...notices, removed });
}
