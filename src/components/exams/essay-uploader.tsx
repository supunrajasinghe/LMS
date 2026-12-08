"use client";

import { ArrowDown, ArrowUp, Camera, ImagePlus, Loader2, Send, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MAX_ANSWER_PHOTOS } from "@/lib/exams/constants";
import { submitEssayAction } from "@/lib/exams/student-actions";
import { compressImage, uploadFile } from "@/lib/uploads/client";

type Photo = { id: string; key: string | null; src: string; progress: number; error?: string };

let n = 0;

/**
 * Answer-sheet photos: camera or gallery, compressed on the phone (≤1600 px,
 * ≤0.8 MB), uploaded one by one, then sent together. Until the paper is
 * marked the student can add, remove or reorder and send again.
 */
export function EssayUploader({ examId, submissionId, savedKeys }: { examId: string; submissionId: string | null; savedKeys: string[] }) {
  const router = useRouter();
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<Photo[]>(() =>
    savedKeys.map((key, i) => ({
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

  const move = (i: number, d: -1 | 1) =>
    setPhotos((ps) => {
      const j = i + d;
      if (j < 0 || j >= ps.length) return ps;
      const next = [...ps];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const busy = photos.some((p) => !p.key && !p.error);
  const ready = photos.filter((p) => p.key);
  // Already sent and nothing changed since: no point sending the same pages again.
  const unchanged =
    submissionId !== null && ready.length === savedKeys.length && ready.every((p, i) => p.key === savedKeys[i]) && photos.length === ready.length;

  function send() {
    start(async () => {
      const keys = ready.map((p) => p.key!);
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

      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="h-11" onClick={() => camera.current?.click()} disabled={photos.length >= MAX_ANSWER_PHOTOS}><Camera /> Take photo</Button>
        <Button type="button" variant="outline" className="h-11" onClick={() => gallery.current?.click()} disabled={photos.length >= MAX_ANSWER_PHOTOS}><ImagePlus /> From gallery</Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">One photo per page, in order. Photos are made smaller on your phone before upload.</p>
      <Button className="mt-4 h-11 w-full" onClick={send} disabled={sending || busy || ready.length === 0 || unchanged}>
        {sending || busy ? <Loader2 className="animate-spin" /> : <Send />}{" "}
        {busy
          ? "Uploading…"
          : unchanged
            ? "Sent — change a page to send again"
            : `Send ${ready.length} ${ready.length === 1 ? "page" : "pages"}${submissionId ? " again" : ""}`}
      </Button>
    </div>
  );
}
