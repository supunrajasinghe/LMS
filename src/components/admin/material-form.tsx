"use client";

import { Loader2 } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/auth/field";
import { FormAlert } from "@/components/auth/form-alert";
import { FileUpload } from "@/components/uploads/file-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/forms/state";
import { createMaterialAction } from "@/lib/materials/actions";
import { monthLabel } from "@/lib/months";
import type { UploadResult } from "@/lib/uploads/client";
import { cn } from "@/lib/utils";
import { MATERIAL_TYPE_LABELS, MATERIAL_TYPES } from "@/lib/materials/constants";

type Props = { batches: { id: string; title: string }[]; months: string[]; defaultMonth: string };

export function MaterialForm(props: Props) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createMaterialAction, {});
  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);
  // Each successful save remounts the fields (keeping visibility/batch/month).
  return <MaterialFields key={state.ok ? `ok-${state.message}` : "form"} {...props} state={state} action={action} pending={pending} />;
}

function MaterialFields({
  batches,
  months,
  defaultMonth,
  state,
  action,
  pending,
}: Props & { state: ActionState; action: (f: FormData) => void; pending: boolean }) {
  const v = state.values ?? {};
  const err = state.fieldErrors ?? {};
  const [visibility, setVisibility] = useState(v.visibility || "PAID");
  const [type, setType] = useState(v.type || "TUTE");
  const [file, setFile] = useState<UploadResult | null>(null);

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormAlert message={state.error} />

      <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
        {(["PAID", "PUBLIC"] as const).map((vis) => (
          <button
            key={vis}
            type="button"
            onClick={() => {
              setVisibility(vis);
              setFile(null); // the file lives in the other bucket: upload again
            }}
            className={cn(
              "rounded-lg px-3 py-2 text-sm font-medium transition",
              visibility === vis ? "bg-card shadow-sm" : "text-muted-foreground",
            )}
          >
            {vis === "PAID" ? "Paid — for a batch & month" : "Free — on the home page"}
          </button>
        ))}
      </div>
      <input type="hidden" name="visibility" value={visibility} />

      {visibility === "PAID" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="batchId" label="Batch" error={err.batchId}>
            <NativeSelect id="batchId" name="batchId" defaultValue={v.batchId ?? ""} aria-invalid={Boolean(err.batchId)}>
              <option value="" disabled>Choose batch</option>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
            </NativeSelect>
          </Field>
          <Field id="month" label="Month" error={err.month}>
            <NativeSelect id="month" name="month" defaultValue={v.month || defaultMonth} aria-invalid={Boolean(err.month)}>
              {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </NativeSelect>
          </Field>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <Field id="type" label="Type" error={err.type}>
          <NativeSelect id="type" name="type" value={type} onChange={(e) => setType(e.target.value)}>
            {MATERIAL_TYPES.map((t) => <option key={t} value={t}>{MATERIAL_TYPE_LABELS[t]}</option>)}
          </NativeSelect>
        </Field>
        <Field id="year" label="Paper year" error={err.year}>
          <Input id="year" name="year" inputMode="numeric" placeholder="2024" defaultValue={v.year} className="h-11 bg-card" />
        </Field>
      </div>

      <Field id="title" label="Title" error={err.title}>
        <Input id="title" name="title" defaultValue={state.ok ? "" : v.title} placeholder="Unit 3 — Constitutions (tute)" className="h-11 bg-card" aria-invalid={Boolean(err.title)} />
      </Field>
      <Field id="description" label="Description (optional)" error={err.description}>
        <Textarea id="description" name="description" defaultValue={state.ok ? "" : v.description} rows={2} className="bg-card" />
      </Field>

      {type === "VIDEO" ? (
        <Field id="videoUrl" label="YouTube link" error={err.videoUrl} hint={visibility === "PAID" ? "Use an Unlisted video: students only see it after their card is active." : undefined}>
          <Input id="videoUrl" name="videoUrl" defaultValue={state.ok ? "" : v.videoUrl} placeholder="https://youtu.be/…" className="h-11 bg-card" aria-invalid={Boolean(err.videoUrl)} />
        </Field>
      ) : (
        <Field id="r2Key" label="File" error={err.r2Key}>
          <FileUpload
            key={visibility}
            intent="material"
            visibility={visibility}
            accept=".pdf,.docx,.pptx,image/*"
            label="Choose a PDF, Word, PowerPoint or image"
            hint="Up to 60 MB"
            invalid={Boolean(err.r2Key)}
            onChange={setFile}
          />
          <input type="hidden" name="r2Key" value={file?.key ?? ""} />
          <input type="hidden" name="fileName" value={file?.fileName ?? ""} />
        </Field>
      )}

      <Button type="submit" disabled={pending} className="h-11 w-full sm:w-auto">
        {pending && <Loader2 className="animate-spin" />} Save material
      </Button>
    </form>
  );
}
