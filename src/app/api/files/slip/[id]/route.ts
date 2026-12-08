/** A bank slip image: the teacher, or the student who uploaded it. 5-minute signed URL. */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { connectDb } from "@/lib/db/mongoose";
import { storage } from "@/lib/storage";
import { Payment } from "@/models/Payment";

export async function GET(_req: Request, ctx: RouteContext<"/api/files/slip/[id]">) {
  const { id } = await ctx.params;
  const session = await getSession();
  if (!session) return new NextResponse("Not signed in", { status: 401 });
  if (!/^[a-f0-9]{24}$/.test(id)) return new NextResponse("Not found", { status: 404 });
  await connectDb();
  const p = await Payment.findById(id, { studentId: 1, slipR2Key: 1 }).lean();
  if (!p?.slipR2Key) return new NextResponse("Not found", { status: 404 });
  const isOwner = String(p.studentId) === session.user.id;
  if (session.user.role !== "ADMIN" && !isOwner) return new NextResponse("Forbidden", { status: 403 });
  const url = await storage().signedGetUrl("private", p.slipR2Key);
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, no-store" } });
}
