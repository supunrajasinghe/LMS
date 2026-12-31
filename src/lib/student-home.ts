import "server-only";
import { studentAnnouncements } from "@/lib/announcements/service";
import type { Home, MonthStatus } from "@/lib/api/types";
import { studentCardStats, studentClasses } from "@/lib/classes/queries";
import { examStats, listStudentExams } from "@/lib/exams/student-queries";
import { examRow } from "@/lib/exams/student-view";
import { currentMonth } from "@/lib/months";

/** The student's home screen, the same on the website and in the app. */
export async function studentHome(user: { id: string; name: string; studentCode?: string | null; examYear?: string | null }): Promise<Home> {
  const month = currentMonth();
  const [cardStats, classes, exams, posts] = await Promise.all([
    studentCardStats(user.id, month),
    studentClasses(user.id, user.examYear),
    listStudentExams(user.id),
    studentAnnouncements(user.id),
  ]);
  const rows = exams.map(examRow);
  // A running clock first, then what can be done now (closing soonest first), then what opens later.
  const order = ["IN_PROGRESS", "TO_DO", "NOT_OPEN"];
  const closes = (r: (typeof rows)[number]) => (r.closesAt ? Date.parse(r.closesAt) : Number.MAX_SAFE_INTEGER);
  return {
    name: user.name,
    studentCode: user.studentCode ?? null,
    month,
    stats: { ...cardStats, ...examStats(exams) },
    cards: classes.flatMap((c) => {
      const status: MonthStatus = c.months.find((m) => m.month === month)?.status ?? "LOCKED";
      return c.mine ? [{ batchId: c.id, title: c.title, status }] : [];
    }),
    toDo: rows.filter((r) => order.includes(r.state)).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || closes(a) - closes(b)).slice(0, 5),
    results: rows.filter((r) => r.state === "MARKED").slice(0, 3),
    announcements: posts.map(({ id, title, body, batchTitle, createdAt }) => ({ id, title, body, batchTitle, createdAt: createdAt.toISOString() })),
  };
}
