"use client";

import { ArrowDown, ArrowUp, Camera, FileText, ImagePlus, Loader2, Send, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { isPdfKey, MAX_ANSWER_PDF_MB, MAX_ANSWER_PHOTOS } from "@/lib/exams/constants";
import { submitEssayAction } from "@/lib/exams/student-actions";
import { compressImage, uploadFile } from "@/lib/uploads/client";

type Photo = { id: string; key: string | null; src: string; progress: number; error?: string };
/** A whole answer as one scanned PDF instead of photos (D-31). */
type Pdf = { key: string | null; name: string; progress: number; error?: string };

let n = 0;

/**
 * Answer-sheet photos: camera or gallery, compressed on the phone (≤1600 px,
 * ≤0.8 MB), uploaded one by one, then sent together. Until the paper is
 * marked the student can add, remove or reorder and send again. Or, instead
 * of photos, one scanned PDF (D-31).
 */
export function EssayUploader({ examId, submissionId, savedKeys }: { examId: string; submissionId: string | null; savedKeys: string[] }) {
  const router = useRouter();
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const savedPdf = savedKeys.length === 1 && isPdfKey(savedKeys[0]);
  const [pdf, setPdf] = useState<Pdf | null>(savedPdf ? { key: savedKeys[0], name: "Your answer.pdf", progress: 1 } : null);
  const [photos, setPhotos] = useState<Photo[]>(() =>
    (savedPdf ? [] : savedKeys).map((key, i) => ({
      id: `saved-${i}`,
      key,
      src: `/api/files/submission/${submissionId}?kind=answer&n=${i}`,
      progress: 1,
    })),
  );
  const [sending, start] = useTransition();

  const patch = (id: string, p: Partial<Photo>) => setPhotos((ps) => ps.map((x) => (x.id === id ? { ...x, ...p } : x)));

  async function add(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_ANSWER_PHOTOS - photos.length;
    const list = [...files].slice(0, room);
    if (files.length > room) toast.warning(`Only ${MAX_ANSWER_PHOTOS} photos per paper.`);
    const items = list.map((f) => ({ id: `p${++n}`, key: null, src: URL.createObjectURL(f), progress: 0 }) satisfies Photo);
    setPhotos((ps) => [...ps, ...items]);
    for (let i = 0; i < list.length; i++) {
      const item = items[i];
      try {
        const small = await compressImage(list[i]);
        const res = await uploadFile(small, { intent: "answer", fileName: small.name, onProgress: (p) => patch(item.id, { progress: p }) });
        patch(item.id, { key: res.key, progress: 1 });
      } catch (error) {
        patch(item.id, { error: error instanceof Error ? error.message : "Upload failed" });
      }
    }
  }

  async function addPdf(file: File | undefined) {
    if (!file) return;
    if (file.type !== "application/pdf") return void toast.error("Choose a PDF file.");
    if (file.size > MAX_ANSWER_PDF_MB * 1024 * 1024) return void toast.error(`The PDF must be under ${MAX_ANSWER_PDF_MB} MB.`);
    setPdf({ key: null, name: file.name, progress: 0 });
    try {
      const res = await uploadFile(file, { intent: "answer-pdf", fileName: file.name, onProgress: (p) => setPdf((x) => (x ? { ...x, progress: p } : x)) });
      setPdf({ key: res.key, name: file.name, progress: 1 });
    } catch (error) {
      setPdf({ key: null, name: file.name, progress: 0, error: error instanceof Error ? error.message : "Upload failed" });
    }
  }

  const move = (i: number, d: -1 | 1) =>
    setPhotos((ps) => {
      const j = i + d;
      if (j < 0 || j >= ps.length) return ps;
      const next = [...ps];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const busy = pdf ? !pdf.key && !pdf.error : photos.some((p) => !p.key && !p.error);
  const ready = photos.filter((p) => p.key);
  const keys = pdf ? (pdf.key ? [pdf.key] : []) : ready.map((p) => p.key!);
  // Already sent and nothing changed since: no point sending the same pages again.
  const unchanged =
    submissionId !== null &&
    keys.length === savedKeys.length &&
    keys.every((k, i) => k === savedKeys[i]) &&
    (pdf ? Boolean(pdf.key) : photos.length === ready.length);

  function send() {
    start(async () => {
      const res = await submitEssayAction(examId, keys);
      if (res.error) return void toast.error(res.error);
      toast.success("Answers sent. You'll see your marks here once the teacher marks them.");
      router.refresh();
    });
  }

  return (
    <div>
      <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
      <input ref={gallery} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
      <input ref={pdfInput} type="file" accept="application/pdf" className="sr-only" tabIndex={-1} onChange={(e) => { void addPdf(e.target.files?.[0]); e.target.value = ""; }} />

      {pdf && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border bg-background p-3">
          <FileText className="size-8 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {pdf.key && submissionId && savedKeys[0] === pdf.key ? (
                <a href={`/api/files/submission/${submissionId}?kind=answer&n=0`} target="_blank" rel="noreferrer" className="hover:underline">{pdf.name}</a>
              ) : (
                pdf.name
              )}
            </p>
            {pdf.error ? (
              <p className="text-xs text-destructive">{pdf.error}</p>
            ) : !pdf.key ? (
              <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${Math.round(pdf.progress * 100)}%` }} /></div>
            ) : (
              <p className="text-xs text-muted-foreground">PDF ready</p>
            )}
          </div>
          <button type="button" onClick={() => setPdf(null)} className="grid size-8 place-items-center rounded-md hover:bg-muted" aria-label="Remove the PDF">
            <X className="size-4" />
          </button>
        </div>
      )}

      {photos.length > 0 && (
        <ol className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p, i) => (
            <li key={p.id} className="relative overflow-hidden rounded-xl border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt={`Answer page ${i + 1}`} className="aspect-[3/4] w-full object-cover" />
              <span className="absolute left-2 top-2 rounded-md bg-background/90 px-1.5 py-0.5 text-xs font-semibold">Page {i + 1}</span>
              <div className="absolute right-1.5 top-1.5 flex gap-1">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="grid size-7 place-items-center rounded-md bg-background/90 disabled:opacity-40" aria-label={`Move page ${i + 1} earlier`}><ArrowUp className="size-3.5" /></button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === photos.length - 1} className="grid size-7 place-items-center rounded-md bg-background/90 disabled:opacity-40" aria-label={`Move page ${i + 1} later`}><ArrowDown className="size-3.5" /></button>
                <button type="button" onClick={() => setPhotos((ps) => ps.filter((x) => x.id !== p.id))} className="grid size-7 place-items-center rounded-md bg-background/90" aria-label={`Remove page ${i + 1}`}><X className="size-3.5" /></button>
              </div>
              {!p.key && !p.error && (
                <div className="absolute inset-x-0 bottom-0 h-1.5 bg-background/70"><div className="h-full bg-primary transition-all" style={{ width: `${Math.round(p.progress * 100)}%` }} /></div>
              )}
              {p.error && <p className="absolute inset-x-0 bottom-0 bg-destructive px-2 py-1 text-xs text-white">{p.error}</p>}
            </li>
          ))}
        </ol>
      )}

      {!pdf && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="h-11" onClick={() => camera.current?.click()} disabled={photos.length >= MAX_ANSWER_PHOTOS}><Camera /> Take photo</Button>
            <Button type="button" variant="outline" className="h-11" onClick={() => gallery.current?.click()} disabled={photos.length >= MAX_ANSWER_PHOTOS}><ImagePlus /> From gallery</Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">One photo per page, in order. Photos are made smaller on your phone before upload.</p>
          {photos.length === 0 && (
            <button type="button" onClick={() => pdfInput.current?.click()} className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              <FileText className="size-4" /> Scanned your answers into a PDF? Upload the PDF instead
            </button>
          )}
        </>
      )}
      <Button className="mt-4 h-11 w-full" onClick={send} disabled={sending || busy || keys.length === 0 || unchanged}>
        {sending || busy ? <Loader2 className="animate-spin" /> : <Send />}{" "}
        {busy
          ? "Uploading…"
          : unchanged
            ? pdf
              ? "Sent — choose another PDF to send again"
              : "Sent — change a page to send again"
            : pdf
              ? `Send PDF${submissionId ? " again" : ""}`
              : `Send ${ready.length} ${ready.length === 1 ? "page" : "pages"}${submissionId ? " again" : ""}`}
      </Button>
    </div>
  );
}
