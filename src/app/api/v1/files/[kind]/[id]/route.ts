import { ApiError, optionalStudent, route } from "@/lib/api/http";
import type { FileLink } from "@/lib/api/types";
import { isFileKind, openFile } from "@/lib/files/access";

const typeOf = (key: string): FileLink["type"] => (/\.pdf$/i.test(key) ? "pdf" : /\.(jpe?g|png|webp|gif)$/i.test(key) ? "image" : "other");

/** The same check as the website's /api/files, answered with a link instead of a redirect. */
export const GET = route(async (req, ctx: RouteContext<"/api/v1/files/[kind]/[id]">): Promise<FileLink> => {
  const { kind, id } = await ctx.params;
  if (!isFileKind(kind)) throw new ApiError(404, "NOT_FOUND", "Not found.");
  const p = req.nextUrl.searchParams;
  const file = await openFile(kind, id, await optionalStudent(req), { q: p.get("q"), kind: p.get("kind"), n: p.get("n") });
  return { url: file.url, type: typeOf(file.key), fileName: file.fileName };
});
