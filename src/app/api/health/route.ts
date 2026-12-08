import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/mongo";

export const dynamic = "force-dynamic";

/** Container health check: the server is up and MongoDB answers a ping. */
export async function GET() {
  try {
    await getDb().command({ ping: 1 });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
