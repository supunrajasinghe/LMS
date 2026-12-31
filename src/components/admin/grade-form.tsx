"use client";

import { ImagePlus, Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAX_CORRECTED_PHOTOS } from "@/lib/exams/constants";
import { gradeEssayAction } from "@/lib/exams/marking-actions";
import { compressImage, uploadFile } from "@/lib/uploads/client";
import { useTr } from "@/lib/i18n/admin-client";
import { useMessage } from "@/lib/i18n/client";

type Corrected = { id: string; key: string | null; src: string; error?: string };
let n = 0;

export function GradeForm({
  submissionId,
  total,
  initialScore,
  initialFeedback,
  savedCorrected,
  nextId,
}: {
  submissionId: string;
  total: number;
  initialScore: number | null;
  initialFeedback: string;
  savedCorrected: string[];
  nextId: string | null;
}) {
  const tr = useTr();
  const tm = useMessage();
  const router = useRouter();
  const [score, setScore] = useState(initialScore === null ? "" : String(initialScore));
  const [feedback, setFeedback] = useState(initialFeedback);
  const [images, setImages] = useState<Corrected[]>(() =>
    savedCorrected.map((key, i) => ({ id: `s${i}`, key, src: `/api/files/submission/${submissionId}?kind=corrected&n=${i}` })),
  );
  const [pending, start] = useTransition();
  const picker = useRef<HTMLInputElement>(null);

  async function add(files: FileList | null) {
    if (!files) return;
    const list = [...files].slice(0, MAX_CORRECTED_PHOTOS - images.length);
    const items = list.map((f) => ({ id: `c${++n}`, key: null, src: URL.createObjectURL(f) }) satisfies Corrected);
    setImages((xs) => [...xs, ...items]);
    for (let i = 0; i < list.length; i++) {
      try {
        const res = await uploadFile(await compressImage(list[i]), { intent: "corrected", fileName: list[i].name });
        setImages((xs) => xs.map((x) => (x.id === items[i].id ? { ...x, key: res.key } : x)));
      } catch (e) {
        setImages((xs) => xs.map((x) => (x.id === items[i].id ? { ...x, error: e instanceof Error ? (tm(e.message) ?? tr("Failed")) : tr("Failed") } : x)));
      }
    }
  }

  const uploading = images.some((x) => !x.key && !x.error);
  const value = Number(score);
  const valid = score.trim() !== "" && Number.isFinite(value) && value >= 0 && value <= total;

  function save(goNext: boolean) {
    start(async () => {
      const res = await gradeEssayAction({
        submissionId,
        score: value,
        feedback,
        correctedKeys: images.filter((x) => x.key).map((x) => x.key!),
      });
      if (res.error) return void toast.error(tm(res.error));
      toast.success(tr("Marks saved. The student can see them now."));
      if (goNext && nextId) router.push(`/admin/submissions/${nextId}`);
      else router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="score">{tr("Marks")}</Label>
        <div className="flex items-center gap-2">
          <Input id="score" inputMode="decimal" value={score} onChange={(e) => setScore(e.target.value)} className="h-12 w-28 bg-card text-center text-xl font-semibold" aria-invalid={score !== "" && !valid} />
          <span className="text-lg text-muted-foreground">/ {total}</span>
          {valid && <span className="ml-auto text-lg font-semibold text-primary">{Math.round((value / total) * 100)}%</span>}
        </div>
        {score !== "" && !valid && <p className="text-sm text-destructive">{tr("Between 0 and {max}.", { max: total })}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="feedback">{tr("Feedback to the student")}</Label>
        <Textarea id="feedback" value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={5} className="bg-card" placeholder={tr("What went well, what to improve…")} />
      </div>
      <div className="space-y-2">
        <Label>{tr("Marked pages (optional)")}</Label>
        <input ref={picker} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
        {images.length > 0 && (
          <div className="grid grid-cols-4 gap-2">
            {images.map((x) => (
              <div key={x.id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={x.src} alt="" className="aspect-[3/4] w-full rounded-md border object-cover" />
                {!x.key && !x.error && <Loader2 className="absolute inset-0 m-auto size-5 animate-spin text-primary" />}
                {x.error && <p className="absolute inset-x-0 bottom-0 bg-destructive px-1 text-[10px] text-white">{x.error}</p>}
                <button type="button" onClick={() => setImages((xs) => xs.filter((y) => y.id !== x.id))} className="absolute right-1 top-1 grid size-6 place-items-center rounded bg-background/90" aria-label={tr("Remove marked page")}><X className="size-3.5" /></button>
              </div>
            ))}
          </div>
        )}
        <Button type="button" variant="outline" size="sm" onClick={() => picker.current?.click()}><ImagePlus /> {tr("Add marked pages")}</Button>
      </div>
      <div className="flex flex-wrap gap-2 pt-2">
        <Button onClick={() => save(true)} disabled={!valid || pending || uploading} className="h-11">
          {pending && <Loader2 className="animate-spin" />} {nextId ? tr("Save & next") : tr("Save marks")}
        </Button>
        {nextId && <Button variant="outline" onClick={() => save(false)} disabled={!valid || pending || uploading} className="h-11">{tr("Save")}</Button>}
      </div>
    </div>
  );
}
