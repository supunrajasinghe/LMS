import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { FileError, openFile, type FileKind } from "./access";

/** GET /api/files/<kind>/<id>: checks access, then sends the browser to the file. */
export function fileRoute(kind: FileKind) {
  return async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
    const [{ id }, session] = await Promise.all([ctx.params, getSession()]);
    const query = req.nextUrl.searchParams;
    try {
      const file = await openFile(kind, id, session?.user ?? null, { q: query.get("q"), kind: query.get("kind"), n: query.get("n") });
      return NextResponse.redirect(file.url, { status: 302, headers: { "Cache-Control": "private, no-store" } });
    } catch (error) {
      if (error instanceof FileError) return new NextResponse(error.message, { status: error.status });
      throw error;
    }
  };
}
