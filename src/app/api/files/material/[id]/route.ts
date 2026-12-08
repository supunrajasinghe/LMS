/**
 * The paid-content gate (spec §5). Free files redirect to their public URL.
 * Paid files need a teacher, or a student with an ACTIVE card for the
 * material's batch + month; then a 5-minute signed URL. Otherwise 403.
 */
import { NextResponse } from "next/server";
import { hasActiveCard } from "@/lib/cards/service";
import { connectDb } from "@/lib/db/mongoose";
import { getSession } from "@/lib/auth/session";
import { storage } from "@/lib/storage";
import { Material } from "@/models/Material";

export async function GET(_req: Request, ctx: RouteContext<"/api/files/material/[id]">) {
  const { id } = await ctx.params;
  if (!/^[a-f0-9]{24}$/.test(id)) return new NextResponse("Not found", { status: 404 });
  await connectDb();
  const m = await Material.findById(id).lean();
  if (!m?.r2Key) return new NextResponse("Not found", { status: 404 });

  if (m.visibility === "PUBLIC") {
    if (!m.isPublished) return new NextResponse("Not found", { status: 404 });
    return NextResponse.redirect(storage().publicUrl(m.r2Key), 302);
  }

  const session = await getSession();
  if (!session) return new NextResponse("Log in to open this file", { status: 401 });
  const user = session.user;
  const allowed =
    user.role === "ADMIN" ||
    (user.role === "STUDENT" && m.isPublished && (await hasActiveCard(user.id, String(m.batchId), m.month ?? "")));
  if (!allowed) return new NextResponse("Forbidden: no active card for this month", { status: 403 });

  const url = await storage().signedGetUrl("private", m.r2Key, { downloadName: m.fileName ?? undefined });
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, no-store" } });
}
