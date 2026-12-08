/** The local storage driver's signed GET/PUT endpoint (development only). */
import { NextResponse, type NextRequest } from "next/server";
import { decodeToken, readLocal, writeLocal } from "@/lib/storage/local";
import { storage } from "@/lib/storage";

const MAX_BYTES = 100 * 1024 * 1024;

function tokenFrom(req: NextRequest, op: "get" | "put") {
  if (storage().name !== "local") return null;
  const t = decodeToken(req.nextUrl.searchParams.get("t") ?? "");
  return t && t.op === op ? t : null;
}

export async function GET(req: NextRequest) {
  const t = tokenFrom(req, "get");
  if (!t) return new NextResponse("Link expired or invalid", { status: 403 });
  try {
    const { body, contentType } = await readLocal(t.b, t.k);
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, no-store",
        ...(t.dn ? { "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(t.dn)}` } : {}),
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}

export async function PUT(req: NextRequest) {
  const t = tokenFrom(req, "put");
  if (!t) return new NextResponse("Upload link expired or invalid", { status: 403 });
  const contentType = req.headers.get("content-type") ?? "";
  if (t.ct && contentType !== t.ct) return new NextResponse("Content-Type mismatch", { status: 400 });
  const body = Buffer.from(await req.arrayBuffer());
  if (body.length > MAX_BYTES) return new NextResponse("Too large", { status: 413 });
  await writeLocal(t.b, t.k, body, contentType);
  return new NextResponse(null, { status: 200 });
}
