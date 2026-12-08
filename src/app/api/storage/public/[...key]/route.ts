/** Public-bucket files for the local storage driver (development only). */
import { NextResponse } from "next/server";
import { storage } from "@/lib/storage";
import { readLocal } from "@/lib/storage/local";

export async function GET(_req: Request, ctx: RouteContext<"/api/storage/public/[...key]">) {
  if (storage().name !== "local") return new NextResponse("Not found", { status: 404 });
  const { key } = await ctx.params;
  try {
    const { body, contentType } = await readLocal("public", key.join("/"));
    return new NextResponse(new Uint8Array(body), {
      headers: { "Content-Type": contentType, "Cache-Control": "public, max-age=3600" },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
