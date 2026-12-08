/** CSV of payments received in a month (plan 0001 D-33). Teachers only. */
import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { EXPORT_HEADER, paymentExportRows } from "@/lib/cards/export";
import { CSV_BOM, toCsv } from "@/lib/csv";
import { isMonthKey } from "@/lib/months";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return new NextResponse("Not signed in", { status: 401 });
  if (session.user.role !== "ADMIN") return new NextResponse("Forbidden", { status: 403 });
  const month = req.nextUrl.searchParams.get("month") ?? "";
  if (!isMonthKey(month)) return new NextResponse("Choose a month (YYYY-MM)", { status: 400 });
  const rows = await paymentExportRows(month);
  return new NextResponse(CSV_BOM + toCsv([EXPORT_HEADER, ...rows]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="payments-${month}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
