/** Answer photos (?kind=answer) and marked images (?kind=corrected): the student who owns it, or a teacher. */
import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { connectDb } from "@/lib/db/mongoose";
import { storage } from "@/lib/storage";
import { Submission } from "@/models/Submission";

export async function GET(req: NextRequest, ctx: RouteContext<"/api/files/submission/[id]">) {
  const session = await getSession();
  if (!session) return new NextResponse("Not signed in", { status: 401 });
  const { id } = await ctx.params;
  if (!/^[a-f0-9]{24}$/.test(id)) return new NextResponse("Not found", { status: 404 });
  await connectDb();
  const sub = await Submission.findById(id, { studentId: 1, essayImageR2Keys: 1, correctedImageR2Keys: 1 }).lean();
  if (!sub) return new NextResponse("Not found", { status: 404 });
  if (session.user.role !== "ADMIN" && String(sub.studentId) !== session.user.id) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  const kind = req.nextUrl.searchParams.get("kind") === "corrected" ? "corrected" : "answer";
  const list = kind === "corrected" ? sub.correctedImageR2Keys : sub.essayImageR2Keys;
  const key = list?.[Number(req.nextUrl.searchParams.get("n") ?? 0)];
  if (!key) return new NextResponse("Not found", { status: 404 });
  const url = await storage().signedGetUrl("private", key);
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, no-store" } });
}
