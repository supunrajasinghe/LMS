import { CheckCircle2, Clock, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Files, Lessons } from "@/components/dashboard/materials";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { requireRole } from "@/lib/auth/session";
import { givenMaterials, studentClasses, type MonthTile } from "@/lib/classes/queries";
import type { Dict, Lang } from "@/lib/i18n";
import { getLang, getSiteT, getT } from "@/lib/i18n/server";
import { formatLkr, monthLabel, payableMonths } from "@/lib/months";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).titles.classes };
}

function Tile({ batchId, tile, payable, t, lang }: { batchId: string; tile: MonthTile; payable: boolean; t: Dict; lang: Lang }) {
  const label = monthLabel(tile.month, "long", lang);
  const items = t.common.items(tile.items);
  if (tile.status === "ACTIVE") {
    return (
      <Link href={`/dashboard/classes/${batchId}/${tile.month}`} className="group rounded-xl border border-success/30 bg-success/5 p-3.5 transition hover:border-success/60 hover:shadow-sm">
        <CheckCircle2 className="size-5 text-success" />
        <p className="mt-2 font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{items} · {t.classes.open}</p>
      </Link>
    );
  }
  if (tile.status === "PENDING") {
    return (
      <div className="rounded-xl border border-highlight/40 bg-highlight/10 p-3.5">
        <Clock className="size-5 text-highlight-foreground" />
        <p className="mt-2 font-medium">{label}</p>
        <p className="text-xs break-words text-muted-foreground">{t.classes.slipWaiting}</p>
      </div>
    );
  }
  const body = (
    <>
      <Lock className="size-5 text-muted-foreground" />
      <p className="mt-2 font-medium">{label}</p>
      <p className="text-xs text-muted-foreground">{`${items} · ${payable ? t.classes.payToUnlock : t.classes.locked}`}</p>
    </>
  );
  return payable ? (
    <Link href={`/dashboard/payments?batch=${batchId}&month=${tile.month}`} className="rounded-xl border bg-card p-3.5 transition hover:border-primary/40">{body}</Link>
  ) : (
    <div className="rounded-xl border bg-muted/40 p-3.5 opacity-80">{body}</div>
  );
}

export default async function ClassesPage() {
  const user = await requireRole("STUDENT", "/dashboard/classes");
  const [batches, given, t, lang] = await Promise.all([studentClasses(user.id, user.examYear), givenMaterials(user.id), getT(), getLang()]);
  const lessons = given.filter((m) => m.type === "VIDEO");
  const files = given.filter((m) => m.type !== "VIDEO");
  const payable = new Set(payableMonths());
  const mine = batches.filter((b) => b.mine);
  const others = batches.filter((b) => !b.mine);

  const section = (list: typeof batches) =>
    list.map((b) => (
      <section key={b.id} className="rounded-2xl border bg-card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h2 className="font-semibold">{b.title}</h2>
          <Badge variant="secondary">{t.common.alYear(b.examYear)}</Badge>
          <span className="text-sm text-muted-foreground">{t.classes.perMonth(formatLkr(b.monthlyFee))}</span>
        </div>
        <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4")}>
          {b.months.map((m) => (
            <Tile key={m.month} batchId={b.id} tile={m} payable={payable.has(m.month)} t={t} lang={lang} />
          ))}
        </div>
      </section>
    ));

  return (
    <>
      <PageHeader title={t.classes.title} description={t.classes.description} />
      {batches.length === 0 && given.length === 0 && (
        <p className="rounded-2xl border border-dashed bg-card/60 px-6 py-10 text-center text-sm text-muted-foreground">{t.classes.none}</p>
      )}
      {given.length > 0 && (
        <section className="mb-8">
          <h2 className="font-semibold">{t.classes.given}</h2>
          <p className="mb-3 text-sm text-muted-foreground">{t.classes.givenHint}</p>
          <div className="space-y-4">
            {files.length > 0 && <Files files={files} />}
            {lessons.length > 0 && <Lessons lessons={lessons} />}
          </div>
        </section>
      )}
      <div className="space-y-4">{section(mine)}</div>
      {others.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-sm font-medium text-muted-foreground">{t.classes.others}</h2>
          <div className="space-y-4">{section(others)}</div>
        </>
      )}
    </>
  );
}
