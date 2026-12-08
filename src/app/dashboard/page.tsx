import {
  BookOpen,
  CalendarCheck,
  CreditCard,
  PenLine,
  Trophy,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, StatCard } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { formatMobile, isPlaceholderEmail } from "@/lib/auth/fields";
import { requireRole } from "@/lib/auth/session";
import { StudentAnnouncements } from "@/components/dashboard/announcements";
import { studentAnnouncements } from "@/lib/announcements/service";
import { studentCardStats } from "@/lib/classes/queries";
import { studentExamStats } from "@/lib/exams/student-queries";
import { currentMonth } from "@/lib/months";

export const metadata: Metadata = { title: "My classes" };

export default async function StudentHome() {
  const user = await requireRole("STUDENT", "/dashboard");
  const firstName = user.name.split(" ")[0];
  const [stats, examStats, posts] = await Promise.all([
    studentCardStats(user.id, currentMonth()),
    studentExamStats(user.id),
    studentAnnouncements(user.id),
  ]);
  return (
    <>
      <PageHeader
        title={`Hi, ${firstName} 👋`}
        description="Here's what's happening in your classes."
      />
      <StudentAnnouncements posts={posts} heading="Announcements" />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="relative overflow-hidden rounded-2xl bg-primary p-5 text-primary-foreground sm:p-6">
          <div
            aria-hidden
            className="absolute -right-10 -top-16 size-48 rounded-full bg-white/10"
          />
          <p className="text-sm text-primary-foreground/75">Student code</p>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-wider">
            {user.studentCode ?? "—"}
          </p>
          <p className="mt-3 text-sm text-primary-foreground/80">
            Show this code at the class or write it on your bank slip.
          </p>
        </section>
        <section className="rounded-2xl border bg-card p-5 text-sm sm:p-6">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt className="text-muted-foreground">Mobile</dt>
            <dd className="font-medium">
              {formatMobile(user.phoneNumber) || "—"}
            </dd>
            <dt className="text-muted-foreground">Email</dt>
            <dd className="truncate font-medium">
              {isPlaceholderEmail(user.email) ? "—" : user.email}
            </dd>
            <dt className="text-muted-foreground">School</dt>
            <dd className="font-medium">{user.school ?? "—"}</dd>
            <dt className="text-muted-foreground">District</dt>
            <dd className="font-medium">{user.district ?? "—"}</dd>
            <dt className="text-muted-foreground">A/L year</dt>
            <dd className="font-medium">{user.examYear ?? "—"}</dd>
          </dl>
        </section>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Enrolled batches"
          value={stats.enrolledBatches}
          icon={BookOpen}
        />
        <StatCard
          label="Active cards"
          value={stats.activeThisMonth}
          hint="This month"
          icon={CalendarCheck}
        />
        <StatCard label="Exams to do" value={examStats.toDo} icon={PenLine} />
        <StatCard label="Average score" value={examStats.averagePercent === null ? "—" : `${examStats.averagePercent}%`} icon={Trophy} />
      </div>

      {stats.activeThisMonth === 0 && (
        <section className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-highlight/20 text-highlight-foreground">
              <CreditCard className="size-5" />
            </span>
            <div>
              <h2 className="font-semibold">Activate this month&apos;s card</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Pay this month&apos;s class fee to unlock tutes, lessons and
                papers for your batch.
              </p>
            </div>
          </div>
          <Button asChild>
            <Link href="/dashboard/payments">Go to payments</Link>
          </Button>
        </section>
      )}
    </>
  );
}
