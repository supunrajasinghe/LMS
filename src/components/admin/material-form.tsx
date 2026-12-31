"use client";

import { Loader2 } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { AudiencePicker } from "@/components/admin/audience-picker";
import { Field } from "@/components/auth/field";
import { FormAlert } from "@/components/auth/form-alert";
import { FileUpload } from "@/components/uploads/file-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/forms/state";
import { createMaterialAction, updateMaterialAction } from "@/lib/materials/actions";
import type { EditableMaterial } from "@/lib/materials/admin";
import type { UploadResult } from "@/lib/uploads/client";
import { MATERIAL_TYPE_LABELS, MATERIAL_TYPES } from "@/lib/materials/constants";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

type Props = { material?: EditableMaterial; batches: { id: string; title: string }[]; months: string[]; defaultMonth: string };

export function MaterialForm({ material, ...lists }: Props) {
  const tm = useMessage();
  const tr = useTr();
  const save = material ? updateMaterialAction : createMaterialAction;
  // `id` stays the last saved one, so a refused save after it keeps the uploaded file.
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, form) => ({ id: prev.id, ...(await save(prev, form)) }), {});
  const [isFree, setFree] = useState(material?.visibility === "PUBLIC");
  useEffect(() => {
    if (state.ok && state.message) toast.success(tm(state.message));
  }, [state, tm]);
  // A file stays in its bucket (public or private), so an uploaded one can't move between free and paid.
  const fixedFree = material?.hasFile && material.visibility === "PUBLIC";

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormAlert message={state.error} />
      <input type="hidden" name="id" value={material?.id ?? ""} />
      {fixedFree ? (
        <p className="rounded-xl bg-muted px-3 py-2.5 text-sm text-muted-foreground">
          {tr("Free for everyone, on the home page. To make it paid, add the file again and delete this one.")}
          <input type="hidden" name="visibility" value="PUBLIC" />
        </p>
      ) : (
        <AudiencePicker
          {...lists}
          legend={tr("Who can open this?")}
          saved={material}
          errors={state.fieldErrors ?? {}}
          free={material?.hasFile ? null : { label: tr("Everyone (free)"), hint: tr("Anyone, on the home page. No account needed.") }}
          onVisibility={(v) => setFree(v === "PUBLIC")}
        />
      )}
      {/* Each save starts the fields again; who can open it stays for the next upload. */}
      <MaterialFields key={state.id ?? "form"} material={material} isFree={isFree} state={state} />
      <Button type="submit" disabled={pending} className="h-11 w-full sm:w-auto">
        {pending && <Loader2 className="animate-spin" />} {material ? tr("Save changes") : tr("Save material")}
      </Button>
    </form>
  );
}

function MaterialFields({ material, isFree, state }: { material?: EditableMaterial; isFree: boolean; state: ActionState }) {
  const tr = useTr();
  const v: Record<string, string | undefined> = state.values ?? (material && { title: material.title, description: material.description, type: material.type, year: material.year, videoUrl: material.videoUrl }) ?? {};
  const err = state.fieldErrors ?? {};
  const [type, setType] = useState(v.type || "TUTE");
  const [upload, setUpload] = useState<{ file: UploadResult; isFree: boolean } | null>(null);
  // The file lives in one bucket: switching between free and paid needs a new upload.
  const file = upload?.isFree === isFree ? upload.file : null;
  const types = material ? MATERIAL_TYPES.filter((t) => (t === "VIDEO") === (material.type === "VIDEO")) : MATERIAL_TYPES;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <Field id="type" label={tr("Type")} error={err.type}>
          <NativeSelect id="type" name="type" value={type} onChange={(e) => setType(e.target.value)}>
            {types.map((t) => <option key={t} value={t}>{tr(MATERIAL_TYPE_LABELS[t])}</option>)}
          </NativeSelect>
        </Field>
        <Field id="year" label={tr("Paper year")} error={err.year}>
          <Input id="year" name="year" inputMode="numeric" placeholder="2024" defaultValue={v.year} className="h-11 bg-card" />
        </Field>
      </div>

      <Field id="title" label={tr("Title")} error={err.title}>
        <Input id="title" name="title" defaultValue={v.title} placeholder={tr("Unit 3 — Constitutions (tute)")} className="h-11 bg-card" aria-invalid={Boolean(err.title)} />
      </Field>
      <Field id="description" label={tr("Description (optional)")} error={err.description}>
        <Textarea id="description" name="description" defaultValue={v.description} rows={2} className="bg-card" />
      </Field>

      {type === "VIDEO" ? (
        <Field id="videoUrl" label={tr("YouTube link")} error={err.videoUrl} hint={isFree ? undefined : tr("Use an Unlisted video, so it can't be found on YouTube.")}>
          <Input id="videoUrl" name="videoUrl" defaultValue={v.videoUrl} placeholder="https://youtu.be/…" className="h-11 bg-card" aria-invalid={Boolean(err.videoUrl)} />
        </Field>
      ) : material ? (
        <p className="text-sm text-muted-foreground">{tr("File")}: <span className="font-medium text-foreground">{material.fileName ?? tr("none")}</span>. {tr("To change the file, add it as a new material.")}</p>
      ) : (
        <Field id="r2Key" label={tr("File")} error={err.r2Key}>
          <FileUpload
            key={String(isFree)}
            intent="material"
            visibility={isFree ? "PUBLIC" : "PAID"}
            accept=".pdf,.docx,.pptx,image/*"
            label={tr("Choose a PDF, Word, PowerPoint or image")}
            hint={tr("Up to 60 MB")}
            invalid={Boolean(err.r2Key)}
            onChange={(f) => setUpload(f && { file: f, isFree })}
          />
          <input type="hidden" name="r2Key" value={file?.key ?? ""} />
          <input type="hidden" name="fileName" value={file?.fileName ?? ""} />
        </Field>
      )}
    </>
  );
}
