/**
 * POST /api/webhooks/payhere — PayHere's server-to-server notify (D-20).
 * Public by design (PayHere cannot sign in): trust comes only from the
 * md5sig and our own order/amount checks. Form-encoded, ≤ 8 KB, never echoes input.
 */
import { NextResponse } from "next/server";
import { payhereEnabled } from "@/lib/payhere/config";
import { handleNotify } from "@/lib/payhere/service";

export const dynamic = "force-dynamic";

const MAX_BYTES = 8 * 1024;
const reply = (status: number, body = "OK") =>
  new NextResponse(body, { status, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (!payhereEnabled()) return reply(404, "Not found");
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/x-www-form-urlencoded")) {
    return reply(400, "Bad request");
  }
  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > MAX_BYTES) return reply(400, "Bad request");
  const raw: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(text)) raw[k] = v;
  try {
    const result = await handleNotify(raw);
    if (result.httpStatus === 200) console.info("[payhere] notify", raw.order_id, result.outcome);
    return reply(result.httpStatus, result.httpStatus === 200 ? "OK" : "Bad request");
  } catch (error) {
    // 500 makes PayHere retry later.
    console.error("[payhere] notify failed", error);
    return reply(500, "Error");
  }
}

export function GET() {
  return reply(405, "Method not allowed");
}
