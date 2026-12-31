"use client";

import { Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Field } from "@/components/auth/field";
import { FormAlert } from "@/components/auth/form-alert";
import { FileUpload } from "@/components/uploads/file-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { saveSettingsAction } from "@/lib/settings/actions";
import { MAX_HIGHLIGHTS, MAX_SCHEDULE_ROWS, NOTICE_LABELS, type NoticeKind, type ScheduleRow, type SiteSettings } from "@/lib/site";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

const NEW_ROW: ScheduleRow = { batch: "", batchSi: "", day: "", daySi: "", time: "", timeSi: "", mode: "", modeSi: "" };
const COLUMNS = [
  { key: "batch", label: "batch", si: "batchSi", ph: "2027 A/L Theory", phSi: "2027 උසස් පෙළ න්‍යාය" },
  { key: "day", label: "day", si: "daySi", ph: "Saturday", phSi: "සෙනසුරාදා" },
  { key: "time", label: "time", si: "timeSi", ph: "8.00 am – 12.00 pm", phSi: "පෙ.ව. 8.00 – ප.ව. 12.00" },
  { key: "mode", label: "mode", si: "modeSi", ph: "Hall + Online", phSi: "ශාලාව + ඔන්ලයින්" },
] as const;

type Props = { initial: SiteSettings; photoUrl: string | null; smsLive: boolean };

/** Everything on one form, saved together (plan 0001 D-28). */
export function SettingsForm({ initial, photoUrl, smsLive }: Props) {
  const tr = useTr();
  const tm = useMessage();
  const router = useRouter();
  const [v, setV] = useState<SiteSettings>(initial);
  const [preview, setPreview] = useState<string | null>(photoUrl);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [saving, start] = useTransition();

  const set = <K extends keyof SiteSettings>(k: K, value: SiteSettings[K]) => setV((s) => ({ ...s, [k]: value }));
  const setIn = <K extends "teacher" | "contact" | "bank">(k: K, field: keyof SiteSettings[K], value: string) =>
    setV((s) => ({ ...s, [k]: { ...s[k], [field]: value } }));

  /** Keeps each point with its Sinhala. */
  const setPoints = (keep: (_: string, i: number) => boolean) =>
    setV((s) => ({ ...s, highlights: s.highlights.filter(keep), highlightsSi: s.highlightsSi.filter(keep) }));

  function save() {
    start(async () => {
      setFormError(undefined);
      const res = await saveSettingsAction(v);
      setErrors(res.fieldErrors ?? {});
      if (!res.ok) {
        setFormError(res.error ?? tr("Some fields need fixing."));
        return;
      }
      toast.success(tr("Saved. The home page shows the new details now."));
      router.refresh();
    });
  }

  const text = (id: string, label: string, value: string, onChange: (s: string) => void, hint?: string, placeholder?: string) => (
    <Field id={id} label={label} error={errors[id]} hint={hint}>
      <Input id={id} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(errors[id])} />
    </Field>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="max-w-3xl space-y-6 pb-24"
      noValidate
    >
      <p className="rounded-xl border bg-secondary/60 px-4 py-3 text-sm">
        {tr("Boxes marked සිංහල are optional. Visitors who choose Sinhala see that text; where a box is empty they see the English one.")}
      </p>
      <Section title={tr("Institute")} description={tr("Shown in the page header, browser tab and footer.")}>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("name", tr("Institute name"), v.name, (s) => set("name", s))}
          {text("announcement", tr("Home page badge"), v.announcement, (s) => set("announcement", s), tr("Leave empty to hide it."), "2027 A/L classes now enrolling")}
        </div>
        {text("announcementSi", tr("Home page badge (සිංහල)"), v.announcementSi, (s) => set("announcementSi", s), undefined, "2027 උසස් පෙළ පන්ති සඳහා දැන් ලියාපදිංචි වන්න")}
        {text("tagline", tr("Tagline"), v.tagline, (s) => set("tagline", s), tr("One sentence for search results and the footer."))}
        {text("taglineSi", tr("Tagline (සිංහල)"), v.taglineSi, (s) => set("taglineSi", s))}
      </Section>

      <Section title={tr("Teacher")}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="shrink-0">
            {preview ? (
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt={tr("Teacher")} className="size-24 rounded-2xl border object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setPreview(null);
                    setV((s) => ({ ...s, teacher: { ...s.teacher, photoKey: null } }));
                  }}
                  className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full border bg-background shadow-sm"
                  aria-label={tr("Remove photo")}
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ) : (
              <div className="w-full sm:w-56">
                <FileUpload
                  intent="site-image"
                  accept="image/jpeg,image/png,image/webp"
                  compress
                  label={tr("Add a photo")}
                  hint={tr("Square works best")}
                  invalid={Boolean(errors["teacher.photoKey"])}
                  onChange={(r) => setV((s) => ({ ...s, teacher: { ...s.teacher, photoKey: r?.key ?? null } }))}
                />
                {errors["teacher.photoKey"] && <p className="mt-1 text-sm text-destructive">{tm(errors["teacher.photoKey"])}</p>}
              </div>
            )}
          </div>
          <div className="grid flex-1 gap-4 sm:grid-cols-2">
            {text("teacher.name", tr("Name"), v.teacher.name, (s) => setIn("teacher", "name", s), undefined, "Mrs. Madhushi Abesekara")}
            {text("teacher.nameSi", tr("Name (සිංහල)"), v.teacher.nameSi, (s) => setIn("teacher", "nameSi", s))}
            {text("teacher.title", tr("Qualifications"), v.teacher.title, (s) => setIn("teacher", "title", s), tr("Several? Separate them with \" · \" to put each on its own line."), "B.A. (Hons) in Political Science · M.A.")}
            {text("teacher.titleSi", tr("Qualifications (සිංහල)"), v.teacher.titleSi, (s) => setIn("teacher", "titleSi", s))}
            {text("teacher.subject", tr("Subject (English)"), v.teacher.subject, (s) => setIn("teacher", "subject", s))}
            {text("teacher.subjectSi", tr("Subject (සිංහල)"), v.teacher.subjectSi, (s) => setIn("teacher", "subjectSi", s), tr("Also shown under the English headline. Empty hides that line."))}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">{tr("Points on the teacher card")}</p>
          {v.highlights.map((h, i) => (
            <div key={i} className="flex items-start gap-2 max-sm:pb-2">
              <div className="grid flex-1 gap-2 sm:grid-cols-2">
                <Input
                  value={h}
                  aria-label={tr("Point {n}", { n: i + 1 })}
                  aria-invalid={Boolean(errors[`highlights.${i}`])}
                  onChange={(e) => set("highlights", v.highlights.map((x, j) => (j === i ? e.target.value : x)))}
                />
                <Input
                  lang="si"
                  value={v.highlightsSi[i] ?? ""}
                  placeholder="සිංහල"
                  aria-label={tr("Point {n} (සිංහල)", { n: i + 1 })}
                  aria-invalid={Boolean(errors[`highlightsSi.${i}`])}
                  onChange={(e) => set("highlightsSi", v.highlights.map((_, j) => (j === i ? e.target.value : (v.highlightsSi[j] ?? ""))))}
                />
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label={tr("Remove point {n}", { n: i + 1 })} onClick={() => setPoints((_, j) => j !== i)}>
                <Trash2 />
              </Button>
            </div>
          ))}
          {v.highlights.some((_, i) => errors[`highlights.${i}`]) && <p className="text-sm text-destructive">{tr("Fill in or remove the empty point.")}</p>}
          {v.highlights.map((_, i) => errors[`highlightsSi.${i}`]).find(Boolean) && <p className="text-sm text-destructive">{tr("Keep each Sinhala point under 130 characters.")}</p>}
          {v.highlights.length < MAX_HIGHLIGHTS && (
            <Button type="button" variant="outline" size="sm" onClick={() => setV((s) => ({ ...s, highlights: [...s.highlights, ""], highlightsSi: [...s.highlightsSi, ""] }))}>
              <Plus /> {tr("Add a point")}
            </Button>
          )}
        </div>
      </Section>

      <Section title={tr("Class schedule")} description={tr("The cards under “Class schedule” on the home page. Remove all rows to hide the section.")}>
        <div className="space-y-3">
          {v.schedule.map((row, i) => {
            const upd = (k: keyof typeof row, s: string) => set("schedule", v.schedule.map((r, j) => (j === i ? { ...r, [k]: s } : r)));
            const rowError = COLUMNS.flatMap((c) => [c.key, c.si]).map((k) => errors[`schedule.${i}.${k}`]).find(Boolean);
            return (
              <div key={i} className="grid gap-2 rounded-xl border bg-background p-3 sm:grid-cols-[1.4fr_1fr_1.2fr_1fr_auto]">
                {COLUMNS.map(({ key, label, si, ph, phSi }) => (
                  <div key={key} className="space-y-2">
                    <Input
                      value={row[key]}
                      placeholder={ph}
                      aria-label={tr("Row {n} {key}", { n: i + 1, key: tr(label) })}
                      aria-invalid={Boolean(errors[`schedule.${i}.${key}`])}
                      onChange={(e) => upd(key, e.target.value)}
                    />
                    <Input
                      lang="si"
                      value={row[si]}
                      placeholder={phSi}
                      aria-label={tr("Row {n} {key} (සිංහල)", { n: i + 1, key: tr(label) })}
                      aria-invalid={Boolean(errors[`schedule.${i}.${si}`])}
                      onChange={(e) => upd(si, e.target.value)}
                    />
                  </div>
                ))}
                <Button type="button" variant="ghost" size="icon" aria-label={tr("Remove row {n}", { n: i + 1 })} onClick={() => set("schedule", v.schedule.filter((_, j) => j !== i))}>
                  <Trash2 />
                </Button>
                {rowError && <p className="text-sm text-destructive sm:col-span-5">{tm(rowError)}</p>}
              </div>
            );
          })}
          {v.schedule.length < MAX_SCHEDULE_ROWS && (
            <Button type="button" variant="outline" size="sm" onClick={() => set("schedule", [...v.schedule, NEW_ROW])}>
              <Plus /> {tr("Add a class")}
            </Button>
          )}
        </div>
      </Section>

      <Section title={tr("Contact")}>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("contact.phone", tr("Phone"), v.contact.phone, (s) => setIn("contact", "phone", s), undefined, "+94 77 123 4567")}
          {text("contact.whatsapp", tr("WhatsApp number"), v.contact.whatsapp, (s) => setIn("contact", "whatsapp", s), tr("Digits with country code, e.g. 94771234567. Empty hides the link."))}
        </div>
      </Section>

      <Section title={tr("Bank account")} description={tr("Shown to students on the Payments page when they deposit the class fee.")}>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("bank.bank", tr("Bank"), v.bank.bank, (s) => setIn("bank", "bank", s))}
          {text("bank.branch", tr("Branch"), v.bank.branch, (s) => setIn("bank", "branch", s))}
          {text("bank.accountName", tr("Account name"), v.bank.accountName, (s) => setIn("bank", "accountName", s))}
          {text("bank.accountNumber", tr("Account number"), v.bank.accountNumber, (s) => setIn("bank", "accountNumber", s))}
        </div>
      </Section>

      <Section
        title={tr("SMS notices to students")}
        description={tr("Each SMS is one message to the student's mobile and costs one SMS credit.")}
      >
        {!smsLive && (
          <p className="rounded-lg bg-secondary px-3 py-2 text-sm text-muted-foreground">
            {tr("SMS is not connected yet (SMS_PROVIDER is not fitsms), so notices only appear in the server log.")}
          </p>
        )}
        <ul className="divide-y rounded-xl border bg-background">
          {(Object.keys(NOTICE_LABELS) as NoticeKind[]).map((k) => (
            <li key={k} className="flex items-center justify-between gap-4 p-3">
              <label htmlFor={`notice-${k}`} className="cursor-pointer">
                <span className="block text-sm font-medium">{tr(NOTICE_LABELS[k].label)}</span>
                <span className="block text-xs text-muted-foreground">{tr(NOTICE_LABELS[k].hint)}</span>
              </label>
              <Switch id={`notice-${k}`} aria-label={tr(NOTICE_LABELS[k].label)} checked={v.notices[k]} onCheckedChange={(on) => set("notices", { ...v.notices, [k]: on })} />
            </li>
          ))}
        </ul>
      </Section>

      <div className="sticky bottom-[calc(3.85rem+env(safe-area-inset-bottom))] z-20 lg:bottom-0 -mx-4 flex items-center gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <div className="flex-1">
          <FormAlert message={formError} />
        </div>
        <Button type="submit" className="h-10" disabled={saving}>
          {saving ? <Loader2 className="animate-spin" /> : <Save />} {tr("Save settings")}
        </Button>
      </div>
    </form>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4 shadow-xs sm:p-6">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}
