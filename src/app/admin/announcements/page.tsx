import { splitSiteName } from "@/lib/site";
import { MessageSquareText } from "lucide-react";
import type { Metadata } from "next";
import { AnnouncementForm } from "@/components/admin/announcement-form";
import { DeleteAnnouncementButton } from "@/components/admin/announcement-delete";
import { PageHeader } from "@/components/shell/page-header";
import { listAnnouncements } from "@/lib/announcements/service";
import { requireRole } from "@/lib/auth/session";
import { listBatches } from "@/lib/batches/queries";
import { getSite } from "@/lib/settings/site";

export const metadata: Metadata = { title: "Announcements" };

const dateFmt = new Intl.DateTimeFormat("en-LK", { day: "numeric", month: "short", timeZone: "Asia/Colombo" });

export default async function AnnouncementsPage() {
  await requireRole("ADMIN", "/admin/announcements");
  const [batches, posts, site] = await Promise.all([listBatches({ activeOnly: true }), listAnnouncements(), getSite()]);
  const now = new Date();
  const smsLive = (process.env.SMS_PROVIDER ?? "console").toLowerCase() === "fitsms";
  return (
    <>
      <PageHeader title="Announcements" description="Tell a batch, or every student, about a class change, an extra class or a new paper." />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.1fr]">
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="mb-4 font-semibold">New announcement</h2>
          <AnnouncementForm batches={batches.map((b) => ({ id: b.id, title: b.title }))} siteName={splitSiteName(site.name).short} smsLive={smsLive} />
        </section>
        <section>
          <h2 className="mb-3 font-semibold">Posted</h2>
          {posts.length === 0 ? (
            <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">Nothing posted yet.</p>
          ) : (
            <ul className="space-y-3">
              {posts.map((p) => {
                const live = p.expiresAt > now;
                return (
                  <li key={p.id} className="rounded-2xl border bg-card p-4">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{p.title}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {p.batchTitle ?? "Every student"} · {dateFmt.format(p.createdAt)} · {live ? `shown until ${dateFmt.format(p.expiresAt)}` : "expired"}
                        </p>
                      </div>
                      <DeleteAnnouncementButton id={p.id} title={p.title} />
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm">{p.body}</p>
                    {p.sms.requested && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <MessageSquareText className="size-3.5" />
                        {p.sms.finished
                          ? `SMS: ${p.sms.sent} sent${p.sms.failed ? `, ${p.sms.failed} failed` : ""}`
                          : `SMS: sending to ${p.sms.recipients}…`}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
