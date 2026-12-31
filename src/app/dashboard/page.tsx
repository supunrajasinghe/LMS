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
import { getSiteT, getT } from "@/lib/i18n/server";
import { currentMonth } from "@/lib/months";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).titles.home };
}

export default async function StudentHome() {
  const user = await requireRole("STUDENT", "/dashboard");
  const firstName = user.name.split(" ")[0];
  const [t, stats, examStats, posts] = await Promise.all([
    getT(),
    studentCardStats(user.id, currentMonth()),
    studentExamStats(user.id),
    studentAnnouncements(user.id),
  ]);
  return (
    <>
      <PageHeader
        title={t.home.greeting(firstName)}
        description={t.home.intro}
      />
      <StudentAnnouncements posts={posts} heading={t.home.announcements} />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="relative overflow-hidden rounded-2xl bg-primary p-5 text-primary-foreground sm:p-6">
          <div
            aria-hidden
            className="absolute -right-10 -top-16 size-48 rounded-full bg-white/10"
          />
          <p className="text-sm text-primary-foreground/75">{t.home.studentCode}</p>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-wider">
            {user.studentCode ?? "—"}
          </p>
          <p className="mt-3 text-sm text-primary-foreground/80">
            {t.home.studentCodeHint}
          </p>
        </section>
        <section className="rounded-2xl border bg-card p-5 text-sm sm:p-6">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt className="text-muted-foreground">{t.home.mobile}</dt>
            <dd className="font-medium">
              {formatMobile(user.phoneNumber) || "—"}
            </dd>
            <dt className="text-muted-foreground">{t.home.email}</dt>
            <dd className="truncate font-medium">
              {isPlaceholderEmail(user.email) ? "—" : user.email}
            </dd>
            <dt className="text-muted-foreground">{t.home.school}</dt>
            <dd className="font-medium">{user.school ?? "—"}</dd>
            <dt className="text-muted-foreground">{t.home.district}</dt>
            <dd className="font-medium">{user.district ?? "—"}</dd>
            <dt className="text-muted-foreground">{t.home.alYear}</dt>
            <dd className="font-medium">{user.examYear ?? "—"}</dd>
          </dl>
        </section>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label={t.home.enrolled}
          value={stats.enrolledBatches}
          icon={BookOpen}
        />
        <StatCard
          label={t.home.activeCards}
          value={stats.activeThisMonth}
          hint={t.home.thisMonth}
          icon={CalendarCheck}
        />
        <StatCard label={t.home.examsToDo} value={examStats.toDo} icon={PenLine} />
        <StatCard label={t.home.averageScore} value={examStats.averagePercent === null ? "—" : `${examStats.averagePercent}%`} icon={Trophy} />
      </div>

      {stats.activeThisMonth === 0 && (
        <section className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-highlight/20 text-highlight-foreground">
              <CreditCard className="size-5" />
            </span>
            <div>
              <h2 className="font-semibold">{t.home.activateTitle}</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {t.home.activateBody}
              </p>
            </div>
          </div>
          <Button asChild>
            <Link href="/dashboard/payments">{t.home.goToPayments}</Link>
          </Button>
        </section>
      )}
    </>
  );
}
