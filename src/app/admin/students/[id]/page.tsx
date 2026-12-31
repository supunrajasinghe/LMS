import { ArrowLeft, CalendarCheck, ClipboardCheck, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RefundPaymentButton, RestoreCardButton, RevokeCardButton } from "@/components/admin/student-actions";
import { StatusBadge } from "@/components/payments/status-badge";
import { PageHeader, StatCard } from "@/components/shell/page-header";
import { formatMobile, isPlaceholderEmail } from "@/lib/auth/fields";
import { requireRole } from "@/lib/auth/session";
import { EXAM_TYPE_LABELS } from "@/lib/exams/constants";
import { formatLkr, monthLabel } from "@/lib/months";
import { getStudentProfile, type ProfileCard } from "@/lib/students/profile";
import { METHOD_LABELS } from "@/models/Payment";
import { dateLabel } from "@/lib/i18n/admin";
import { getTr, getTm } from "@/lib/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Student") });

export default async function StudentProfilePage({ params }: PageProps<"/admin/students/[id]">) {
  const tr = await getTr();
  const tm = await getTm();
  const { id } = await params;
  await requireRole("ADMIN", `/admin/students/${id}`);
  const profile = await getStudentProfile(id);
  if (!profile) notFound();
  const { student: s, cards, payments, results, paidTotal } = profile;

  const byBatch = new Map<string, { title: string; cards: ProfileCard[] }>();
  for (const c of cards) {
    const g = byBatch.get(c.batchId) ?? { title: c.batchTitle, cards: [] };
    g.cards.push(c);
    byBatch.set(c.batchId, g);
  }
  const graded = results.filter((r) => r.status === "GRADED" && r.totalMarks);
  const average = graded.length
    ? Math.round(graded.reduce((sum, r) => sum + (r.score ?? 0) / r.totalMarks!, 0) / graded.length * 100)
    : null;

  const details: [string, string][] = [
    [tr("Mobile"), formatMobile(s.phoneNumber) || "—"],
    [tr("Email"), isPlaceholderEmail(s.email) ? "—" : s.email],
    [tr("School"), s.school ?? "—"],
    [tr("District"), s.district ?? "—"],
    [tr("A/L year"), s.examYear ?? "—"],
    [tr("Joined"), dateLabel(s.createdAt, tr.lang)],
  ];

  return (
    <>
      <Link href="/admin/students" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {tr("Students")}
      </Link>
      <PageHeader title={s.name} description={s.studentCode ?? undefined} />

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-2xl border bg-card p-5 text-sm sm:grid-cols-3 xl:grid-cols-6">
        {details.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="truncate font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard label={tr("Active cards")} value={cards.filter((c) => c.status === "ACTIVE").length} hint={tr("All months")} icon={CalendarCheck} />
        <StatCard label={tr("Paid")} value={formatLkr(paidTotal)} hint={tr("Not counting refunds")} icon={Wallet} />
        <StatCard label={tr("Average")} value={average === null ? "—" : `${average}%`} hint={tr("{n} marked", { n: graded.length })} icon={ClipboardCheck} />
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-2">
        <section className="min-w-0">
          <h2 className="mb-3 font-semibold">{tr("Monthly cards")}</h2>
          {byBatch.size === 0 ? (
            <Empty text={tr("No cards yet. Mark a cash payment or approve a slip to open a month.")} />
          ) : (
            <div className="space-y-4">
              {[...byBatch.entries()].map(([batchId, g]) => (
                <div key={batchId} className="overflow-hidden rounded-2xl border bg-card">
                  <p className="border-b bg-muted/40 px-4 py-2.5 text-sm font-medium">{g.title}</p>
                  <ul className="divide-y">
                    {g.cards.map((c) => (
                      <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                        <span className="w-32 font-medium">{monthLabel(c.month, "long", tr.lang)}</span>
                        <StatusBadge status={c.status === "EXPIRED" && c.revokeNote ? "REVOKED" : c.status} />
                        <span className="text-xs text-muted-foreground">{c.method ? tr(METHOD_LABELS[c.method]) : ""}</span>
                        <span className="ml-auto">
                          {c.status === "ACTIVE" && <RevokeCardButton cardId={c.id} />}
                          {c.status === "EXPIRED" && c.paymentGood && <RestoreCardButton cardId={c.id} />}
                        </span>
                        {c.revokeNote && <p className="w-full text-xs text-muted-foreground">{tm(c.revokeNote)}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <h2 className="mb-3 mt-8 font-semibold">{tr("Exam results")}</h2>
          {results.length === 0 ? (
            <Empty text={tr("No exams sat yet.")} />
          ) : (
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {results.map((r) => (
                <li key={r.submissionId} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{r.examTitle}</p>
                    <p className="text-xs text-muted-foreground">{tr(EXAM_TYPE_LABELS[r.type])} · {dateLabel(r.at, tr.lang)}</p>
                  </div>
                  {r.status === "GRADED" && r.totalMarks ? (
                    <span className="tabular-nums font-medium">
                      {r.score}/{r.totalMarks}{" "}
                      <span className="text-muted-foreground">({Math.round(((r.score ?? 0) / r.totalMarks) * 100)}%)</span>
                    </span>
                  ) : r.status === "SUBMITTED" ? (
                    <Link href={`/admin/submissions/${r.submissionId}`} className="text-primary hover:underline">{tr("Mark")}</Link>
                  ) : (
                    <span className="text-xs text-muted-foreground">{tr("In progress")}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="min-w-0">
          <h2 className="mb-3 font-semibold">{tr("Payments")}</h2>
          {payments.length === 0 ? (
            <Empty text={tr("No payments yet.")} />
          ) : (
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {payments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{monthLabel(p.month, "long", tr.lang)} <span className="font-normal text-muted-foreground">· {tr(METHOD_LABELS[p.method])}</span></p>
                    <p className="truncate text-xs text-muted-foreground">{p.batchTitle} · {dateLabel(p.createdAt, tr.lang)}</p>
                  </div>
                  <span className="tabular-nums">{formatLkr(p.amount)}</span>
                  <StatusBadge status={p.refundedAt ? "REFUNDED" : p.status} />
                  {p.hasSlip && (
                    <a href={`/api/files/slip/${p.id}`} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">{tr("Slip")}</a>
                  )}
                  {p.notes && <p className="w-full text-xs text-highlight-foreground">{tm(p.notes)}</p>}
                  {p.rejectionReason && <p className="w-full text-xs text-destructive">{tm(p.rejectionReason)}</p>}
                  {p.refundNote && <p className="w-full text-xs text-muted-foreground">{tr("Refunded: {note}", { note: tm(p.refundNote) })}</p>}
                  {p.status === "COMPLETED" && !p.refundedAt && (
                    <div className="flex w-full justify-end"><RefundPaymentButton paymentId={p.id} /></div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-8 text-center text-sm text-muted-foreground">{text}</p>;
}
