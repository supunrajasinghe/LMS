/**
 * Exam files behind the exam gate: the essay paper, or ?q=<n> for a
 * question's picture. 5-minute signed URL, only for viewers who may open
 * the exam (canAccessExam).
 */
import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { canAccessExam, loadExam } from "@/lib/exams/service";
import { storage } from "@/lib/storage";

export async function GET(req: NextRequest, ctx: RouteContext<"/api/files/exam/[id]">) {
  const session = await getSession();
  if (!session) return new NextResponse("Not signed in", { status: 401 });
  const exam = await loadExam((await ctx.params).id);
  if (!exam) return new NextResponse("Not found", { status: 404 });
  if (!(await canAccessExam(session.user, exam))) return new NextResponse("Forbidden", { status: 403 });

  const q = req.nextUrl.searchParams.get("q");
  const key = q !== null ? exam.questions[Number(q)]?.questionImageR2Key : exam.paperR2Key;
  if (!key) return new NextResponse("Not found", { status: 404 });
  const url = await storage().signedGetUrl("private", key, {
    downloadName: q === null ? (exam.paperFileName ?? undefined) : undefined,
  });
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, no-store" } });
}
