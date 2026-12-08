"use client";

import { Loader2, Megaphone } from "lucide-react";
import { useActionState, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Field } from "@/components/auth/field";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { audienceInfoAction, postAnnouncementAction } from "@/lib/announcements/actions";
import { announcementSms, EXPIRY_DAYS } from "@/lib/announcements/text";
import type { ActionState } from "@/lib/forms/state";
import { smsEncoding } from "@/lib/sms/encoding";

type Props = { batches: { id: string; title: string }[]; siteName: string; smsLive: boolean };

export function AnnouncementForm(props: Props) {
  const [state, action, pending] = useActionState<ActionState, FormData>(postAnnouncementAction, {});
  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);
  return <Fields key={state.ok ? `ok-${state.id}` : "form"} {...props} state={state} action={action} pending={pending} />;
}

function Fields({ batches, siteName, smsLive, state, action, pending }: Props & { state: ActionState; action: (f: FormData) => void; pending: boolean }) {
  const v = state.ok ? {} : (state.values ?? {});
  const err = state.fieldErrors ?? {};
  const [title, setTitle] = useState(v.title ?? "");
  const [body, setBody] = useState(v.body ?? "");
  const [batchId, setBatchId] = useState(v.batchId ?? "");
  const [sms, setSms] = useState(v.sms === "on");
  const [info, setInfo] = useState<Awaited<ReturnType<typeof audienceInfoAction>>>(null);
  const [loading, start] = useTransition();

  useEffect(() => {
    start(async () => setInfo(await audienceInfoAction(batchId)));
  }, [batchId]);

  const text = announcementSms(siteName, title || "Title", body || "…");
  const shape = smsEncoding(text);
  const tooMany = sms && info !== null && info.withMobile > info.smsLeftToday;

  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert message={state.error} />
      <Field id="title" label="Title" error={err.title}>
        <Input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="No class this Saturday" className="h-10 bg-card" aria-invalid={Boolean(err.title)} />
      </Field>
      <Field id="body" label="Message" error={err.body}>
        <Textarea id="body" name="body" value={body} onChange={(e) => setBody(e.target.value)} rows={4} className="bg-card" placeholder="The hall is closed. We'll do the lesson online on Sunday at 2 pm." aria-invalid={Boolean(err.body)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="batchId" label="Who sees it" error={err.batchId}>
          <NativeSelect id="batchId" name="batchId" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
            <option value="">Every student</option>
            {batches.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
          </NativeSelect>
        </Field>
        <Field id="days" label="Show it for" error={err.days}>
          <NativeSelect id="days" name="days" defaultValue={v.days || "14"}>
            {EXPIRY_DAYS.map((d) => <option key={d} value={d}>{d} days</option>)}
          </NativeSelect>
        </Field>
      </div>
      <p className="text-sm text-muted-foreground">
        {loading || !info ? "Counting students…" : info.students === 0
          ? "No students in this audience yet (nobody has a card for this month or last month)."
          : `${info.students} student${info.students === 1 ? "" : "s"} will see it on their dashboard.`}
      </p>
      <label className="flex items-start gap-2 rounded-xl border bg-background p-3 text-sm">
        <input type="checkbox" name="sms" aria-label="Also send as SMS" checked={sms} onChange={(e) => setSms(e.target.checked)} className="mt-0.5 size-4 accent-[var(--primary)]" />
        <span>
          <span className="font-medium">Also send as SMS</span>
          <span className="block text-muted-foreground">
            {info ? `${info.withMobile} SMS · ${shape.segments} part${shape.segments === 1 ? "" : "s"} each${shape.encoding === "unicode" ? " (Sinhala/Tamil or symbols: costs more)" : ""} · ${info.smsLeftToday} left today` : "…"}
            {!smsLive && " · SMS is not connected yet, so it only goes to the server log."}
          </span>
          {sms && <span className="mt-2 block rounded-md bg-secondary px-2 py-1.5 font-mono text-xs">{text}</span>}
        </span>
      </label>
      {tooMany && <p className="text-sm text-destructive">That is more SMS than are left today. Post without SMS, or send it tomorrow.</p>}
      <Button type="submit" disabled={pending || tooMany}>
        {pending ? <Loader2 className="animate-spin" /> : <Megaphone />} Post announcement
      </Button>
    </form>
  );
}
