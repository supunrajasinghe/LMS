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
import { MAX_HIGHLIGHTS, MAX_SCHEDULE_ROWS, NOTICE_LABELS, type NoticeKind, type SiteSettings } from "@/lib/site";

type Props = { initial: SiteSettings; photoUrl: string | null; smsLive: boolean };

/** Everything on one form, saved together (plan 0001 D-28). */
export function SettingsForm({ initial, photoUrl, smsLive }: Props) {
  const router = useRouter();
  const [v, setV] = useState<SiteSettings>(initial);
  const [preview, setPreview] = useState<string | null>(photoUrl);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [saving, start] = useTransition();

  const set = <K extends keyof SiteSettings>(k: K, value: SiteSettings[K]) => setV((s) => ({ ...s, [k]: value }));
  const setIn = <K extends "teacher" | "contact" | "bank">(k: K, field: keyof SiteSettings[K], value: string) =>
    setV((s) => ({ ...s, [k]: { ...s[k], [field]: value } }));

  function save() {
    start(async () => {
      setFormError(undefined);
      const res = await saveSettingsAction(v);
      setErrors(res.fieldErrors ?? {});
      if (!res.ok) {
        setFormError(res.error ?? "Some fields need fixing.");
        return;
      }
      toast.success("Saved. The home page shows the new details now.");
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
      <Section title="Institute" description="Shown in the page header, browser tab and footer.">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("name", "Institute name", v.name, (s) => set("name", s))}
          {text("announcement", "Home page badge", v.announcement, (s) => set("announcement", s), "Leave empty to hide it.", "2027 A/L classes now enrolling")}
        </div>
        {text("tagline", "Tagline", v.tagline, (s) => set("tagline", s), "One sentence for search results and the footer.")}
      </Section>

      <Section title="Teacher">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="shrink-0">
            {preview ? (
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="Teacher" className="size-24 rounded-2xl border object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setPreview(null);
                    setV((s) => ({ ...s, teacher: { ...s.teacher, photoKey: null } }));
                  }}
                  className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full border bg-background shadow-sm"
                  aria-label="Remove photo"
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
                  label="Add a photo"
                  hint="Square works best"
                  invalid={Boolean(errors["teacher.photoKey"])}
                  onChange={(r) => setV((s) => ({ ...s, teacher: { ...s.teacher, photoKey: r?.key ?? null } }))}
                />
                {errors["teacher.photoKey"] && <p className="mt-1 text-sm text-destructive">{errors["teacher.photoKey"]}</p>}
              </div>
            )}
          </div>
          <div className="grid flex-1 gap-4 sm:grid-cols-2">
            {text("teacher.name", "Name", v.teacher.name, (s) => setIn("teacher", "name", s), undefined, "Mrs. Madhushi Abesekara")}
            {text("teacher.title", "Qualifications", v.teacher.title, (s) => setIn("teacher", "title", s), "Several? Separate them with \" · \" to put each on its own line.", "B.A. (Special) in Political Science · M.A.")}
            {text("teacher.subject", "Subject (English)", v.teacher.subject, (s) => setIn("teacher", "subject", s))}
            {text("teacher.subjectSi", "Subject (සිංහල)", v.teacher.subjectSi, (s) => setIn("teacher", "subjectSi", s), "Leave empty to hide the Sinhala line.")}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Points on the teacher card</p>
          {v.highlights.map((h, i) => (
            <div key={i} className="flex gap-2">
              <Input
                value={h}
                aria-label={`Point ${i + 1}`}
                aria-invalid={Boolean(errors[`highlights.${i}`])}
                onChange={(e) => set("highlights", v.highlights.map((x, j) => (j === i ? e.target.value : x)))}
              />
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove point ${i + 1}`} onClick={() => set("highlights", v.highlights.filter((_, j) => j !== i))}>
                <Trash2 />
              </Button>
            </div>
          ))}
          {v.highlights.some((_, i) => errors[`highlights.${i}`]) && <p className="text-sm text-destructive">Fill in or remove the empty point.</p>}
          {v.highlights.length < MAX_HIGHLIGHTS && (
            <Button type="button" variant="outline" size="sm" onClick={() => set("highlights", [...v.highlights, ""])}>
              <Plus /> Add a point
            </Button>
          )}
        </div>
      </Section>

      <Section title="Class schedule" description="The cards under “Class schedule” on the home page. Remove all rows to hide the section.">
        <div className="space-y-3">
          {v.schedule.map((row, i) => {
            const upd = (k: keyof typeof row, s: string) => set("schedule", v.schedule.map((r, j) => (j === i ? { ...r, [k]: s } : r)));
            const rowError = (["batch", "day", "time", "mode"] as const).map((k) => errors[`schedule.${i}.${k}`]).find(Boolean);
            return (
              <div key={i} className="grid gap-2 rounded-xl border bg-background p-3 sm:grid-cols-[1.4fr_1fr_1.2fr_1fr_auto]">
                {(["batch", "day", "time", "mode"] as const).map((k) => (
                  <Input
                    key={k}
                    value={row[k]}
                    placeholder={{ batch: "2027 A/L Theory", day: "Saturday", time: "8.00 am – 12.00 pm", mode: "Hall + Online" }[k]}
                    aria-label={`Row ${i + 1} ${k}`}
                    aria-invalid={Boolean(errors[`schedule.${i}.${k}`])}
                    onChange={(e) => upd(k, e.target.value)}
                  />
                ))}
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove row ${i + 1}`} onClick={() => set("schedule", v.schedule.filter((_, j) => j !== i))}>
                  <Trash2 />
                </Button>
                {rowError && <p className="text-sm text-destructive sm:col-span-5">{rowError}</p>}
              </div>
            );
          })}
          {v.schedule.length < MAX_SCHEDULE_ROWS && (
            <Button type="button" variant="outline" size="sm" onClick={() => set("schedule", [...v.schedule, { batch: "", day: "", time: "", mode: "" }])}>
              <Plus /> Add a class
            </Button>
          )}
        </div>
      </Section>

      <Section title="Contact">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("contact.phone", "Phone", v.contact.phone, (s) => setIn("contact", "phone", s), undefined, "+94 77 123 4567")}
          {text("contact.whatsapp", "WhatsApp number", v.contact.whatsapp, (s) => setIn("contact", "whatsapp", s), "Digits with country code, e.g. 94771234567. Empty hides the link.")}
        </div>
      </Section>

      <Section title="Bank account" description="Shown to students on the Payments page when they deposit the class fee.">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("bank.bank", "Bank", v.bank.bank, (s) => setIn("bank", "bank", s))}
          {text("bank.branch", "Branch", v.bank.branch, (s) => setIn("bank", "branch", s))}
          {text("bank.accountName", "Account name", v.bank.accountName, (s) => setIn("bank", "accountName", s))}
          {text("bank.accountNumber", "Account number", v.bank.accountNumber, (s) => setIn("bank", "accountNumber", s))}
        </div>
      </Section>

      <Section
        title="SMS notices to students"
        description="Each SMS is one message to the student's mobile and costs one SMS credit."
      >
        {!smsLive && (
          <p className="rounded-lg bg-secondary px-3 py-2 text-sm text-muted-foreground">
            SMS is not connected yet (<code>SMS_PROVIDER</code> is not <code>fitsms</code>), so notices only appear in the server log.
          </p>
        )}
        <ul className="divide-y rounded-xl border bg-background">
          {(Object.keys(NOTICE_LABELS) as NoticeKind[]).map((k) => (
            <li key={k} className="flex items-center justify-between gap-4 p-3">
              <label htmlFor={`notice-${k}`} className="cursor-pointer">
                <span className="block text-sm font-medium">{NOTICE_LABELS[k].label}</span>
                <span className="block text-xs text-muted-foreground">{NOTICE_LABELS[k].hint}</span>
              </label>
              <Switch id={`notice-${k}`} aria-label={NOTICE_LABELS[k].label} checked={v.notices[k]} onCheckedChange={(on) => set("notices", { ...v.notices, [k]: on })} />
            </li>
          ))}
        </ul>
      </Section>

      <div className="sticky bottom-0 -mx-4 flex items-center gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <div className="flex-1">
          <FormAlert message={formError} />
        </div>
        <Button type="submit" className="h-10" disabled={saving}>
          {saving ? <Loader2 className="animate-spin" /> : <Save />} Save settings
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
