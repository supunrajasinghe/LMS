"use client";

import { CheckCircle2, FileUp, Loader2, X } from "lucide-react";
import { useRef, useState } from "react";
import { useMessage, useT } from "@/lib/i18n/client";
import { compressImage, uploadFile, type UploadResult } from "@/lib/uploads/client";
import type { UploadIntent } from "@/lib/uploads/intents";
import { cn } from "@/lib/utils";

type Props = {
  intent: UploadIntent;
  visibility?: string;
  accept: string;
  /** Compress photos on the device before upload (slips, answer sheets). */
  compress?: boolean;
  /** Offer the camera on phones. */
  capture?: boolean;
  label: string;
  hint?: string;
  invalid?: boolean;
  onChange: (result: UploadResult | null) => void;
};

function formatSize(bytes: number) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Picks one file, uploads it straight to storage with progress, reports the key. */
export function FileUpload({ intent, visibility, accept, compress, capture, label, hint, invalid, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const t = useT();
  const tm = useMessage();
  const [state, setState] = useState<
    | { kind: "idle" }
    | { kind: "busy"; name: string; progress: number; step: string }
    | { kind: "done"; result: UploadResult; preview?: string }
    | { kind: "error"; message: string }
  >({ kind: "idle" });

  async function handle(file: File) {
    onChange(null);
    try {
      setState({ kind: "busy", name: file.name, progress: 0, step: compress ? t.upload.preparing : t.upload.uploading });
      const ready = compress ? await compressImage(file) : file;
      setState({ kind: "busy", name: file.name, progress: 0, step: t.upload.uploading });
      const result = await uploadFile(ready, {
        intent,
        visibility,
        fileName: ready instanceof File ? ready.name : file.name,
        onProgress: (p) => setState({ kind: "busy", name: file.name, progress: p, step: t.upload.uploading }),
      });
      const preview = ready.type.startsWith("image/") ? URL.createObjectURL(ready) : undefined;
      setState({ kind: "done", result, preview });
      onChange(result);
    } catch (error) {
      setState({ kind: "error", message: error instanceof Error ? (tm(error.message) ?? t.upload.failed) : t.upload.failed });
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  function clear() {
    setState({ kind: "idle" });
    onChange(null);
  }

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept={accept}
        {...(capture ? { capture: "environment" as const } : {})}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => e.target.files?.[0] && handle(e.target.files[0])}
      />
      {state.kind === "done" ? (
        <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
          {state.preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={state.preview} alt="" className="size-14 rounded-lg object-cover" />
          ) : (
            <CheckCircle2 className="size-6 text-success" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{state.result.fileName}</p>
            <p className="text-xs text-muted-foreground">{t.upload.done} · {formatSize(state.result.size)}</p>
          </div>
          <button type="button" onClick={clear} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted" aria-label={t.upload.remove}>
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={state.kind === "busy"}
          onClick={() => input.current?.click()}
          className={cn(
            "flex w-full flex-col items-center gap-1.5 rounded-xl border-2 border-dashed bg-card px-4 py-6 text-center transition hover:border-primary/50 hover:bg-accent/40",
            invalid && "border-destructive/60",
          )}
        >
          {state.kind === "busy" ? (
            <>
              <Loader2 className="size-6 animate-spin text-primary" />
              <span className="text-sm font-medium">{state.step}</span>
              <span className="h-1.5 w-40 overflow-hidden rounded-full bg-muted">
                <span className="block h-full bg-primary transition-all" style={{ width: `${Math.round(state.progress * 100)}%` }} />
              </span>
            </>
          ) : (
            <>
              <FileUp className="size-6 text-primary" />
              <span className="text-sm font-medium">{label}</span>
              {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
            </>
          )}
        </button>
      )}
      {state.kind === "error" && <p className="mt-1.5 text-sm text-destructive">{state.message}</p>}
    </div>
  );
}
