import { ClipboardCheck, GraduationCap, Receipt, Wallet, CalendarCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, StatCard } from "@/components/shell/page-header";
import { StudentsTable } from "@/components/shell/students-table";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { countStudents, listStudents } from "@/lib/students/queries";
import { adminPaymentStats, revenueByMonth } from "@/lib/cards/queries";
import { RevenueChart } from "@/components/admin/revenue-chart";
import { currentMonth, formatLkr } from "@/lib/months";

export const metadata: Metadata = { title: "Overview" };

export default async function AdminHome() {
  const user = await requireRole("ADMIN", "/admin");
  const month = currentMonth();
  const [total, recent, stats, revenue] = await Promise.all([
    countStudents(),
    listStudents({ limit: 6 }),
    adminPaymentStats(month),
    revenueByMonth(month),
  ]);
  return (
    <>
      <PageHeader title={`Good day, ${user.name.split(" ")[0]}`} description="Your classes at a glance." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatCard label="Students" value={total} hint="Registered" icon={GraduationCap} />
        <StatCard label="Active cards" value={stats.activeCards} hint="This month" icon={CalendarCheck} />
        <Link href="/admin/payments" className="contents"><StatCard label="Pending slips" value={stats.pendingSlips} hint="To approve" icon={Receipt} /></Link>
        <Link href="/admin/submissions" className="contents"><StatCard label="To mark" value={stats.toMark} hint="Essay answers" icon={ClipboardCheck} /></Link>
        <StatCard label="Revenue" value={formatLkr(stats.revenue)} hint="This month" icon={Wallet} />
      </div>
      <div className="mt-6">
        <RevenueChart data={revenue} />
      </div>
      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Newest students</h2>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/admin/students">View all</Link>
          </Button>
        </div>
        <StudentsTable students={recent} />
      </section>
      <p className="mt-8 text-sm text-muted-foreground">
        <Link href="/admin/storage" className="hover:text-foreground hover:underline">Storage — clear out unused uploads</Link>
      </p>
    </>
  );
}
