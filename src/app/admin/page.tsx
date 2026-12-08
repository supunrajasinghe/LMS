import { ClipboardCheck, GraduationCap, Receipt, Wallet, CalendarCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, StatCard } from "@/components/shell/page-header";
import { StudentsTable } from "@/components/shell/students-table";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { countStudents, listStudents } from "@/lib/students/queries";

export const metadata: Metadata = { title: "Overview" };

export default async function AdminHome() {
  const user = await requireRole("ADMIN", "/admin");
  const [total, recent] = await Promise.all([countStudents(), listStudents({ limit: 6 })]);
  return (
    <>
      <PageHeader title={`Good day, ${user.name.split(" ")[0]}`} description="Your classes at a glance." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatCard label="Students" value={total} hint="Registered" icon={GraduationCap} />
        <StatCard label="Active cards" value={0} hint="This month" icon={CalendarCheck} />
        <StatCard label="Pending slips" value={0} hint="To approve" icon={Receipt} />
        <StatCard label="To mark" value={0} hint="Essay answers" icon={ClipboardCheck} />
        <StatCard label="Revenue" value="Rs 0" hint="This month" icon={Wallet} />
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
    </>
  );
}
