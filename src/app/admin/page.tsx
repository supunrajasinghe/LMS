import { Banknote, FilePlus2, Megaphone, PenLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Stats } from "@/components/shell/page-header";
import { StudentsTable } from "@/components/shell/students-table";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { countStudents, listStudents } from "@/lib/students/queries";
import { adminPaymentStats, revenueByMonth } from "@/lib/cards/queries";
import { Waiting } from "@/components/admin/waiting";
import { RevenueChart } from "@/components/admin/revenue-chart";
import { currentMonth, formatLkr } from "@/lib/months";
import { getTr } from "@/lib/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Overview") });

export default async function AdminHome() {
  const tr = await getTr();
  const user = await requireRole("ADMIN", "/admin");
  const month = currentMonth();
  const [total, recent, stats, revenue] = await Promise.all([
    countStudents(),
    listStudents({ limit: 6 }),
    adminPaymentStats(month),
    revenueByMonth(month),
  ]);
  const shortcuts = [
    { href: "/admin/payments?tab=cash", label: tr("Mark cash"), icon: Banknote },
    { href: "/admin/materials/new", label: tr("Add material"), icon: FilePlus2 },
    { href: "/admin/exams/new?type=MCQ", label: tr("New MCQ"), icon: PenLine },
    { href: "/admin/announcements", label: tr("New announcement"), icon: Megaphone },
  ];
  return (
    <>
      <PageHeader title={tr("Good day, {name}", { name: user.name.split(" ")[0] })} description={tr("Your classes at a glance.")} />
      <Waiting />
      <nav aria-label={tr("Shortcuts")} className="mt-4 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {shortcuts.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="flex min-h-14 items-center gap-2.5 rounded-xl border bg-card px-3 py-2 text-sm font-medium leading-tight transition hover:border-primary/50">
            <Icon className="size-5 shrink-0 text-primary" /> {label}
          </Link>
        ))}
      </nav>
      <div className="mt-4">
        <Stats
          items={[
            { label: tr("Students"), value: total, hint: tr("Registered") },
            { label: tr("Active cards"), value: stats.activeCards, hint: tr("This month") },
            { label: tr("Revenue"), value: formatLkr(stats.revenue), hint: tr("This month") },
          ]}
        />
      </div>
      <div className="mt-4">
        <RevenueChart data={revenue} />
      </div>
      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">{tr("Newest students")}</h2>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/admin/students">{tr("View all")}</Link>
          </Button>
        </div>
        <StudentsTable students={recent} />
      </section>
      <p className="mt-8 text-sm text-muted-foreground">
        <Link href="/admin/storage" className="hover:text-foreground hover:underline">{tr("Storage — clear out unused uploads")}</Link>
      </p>
    </>
  );
}
