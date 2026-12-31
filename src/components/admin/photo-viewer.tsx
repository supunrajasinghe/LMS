"use client";

import { ChevronLeft, ChevronRight, ExternalLink, Maximize, RotateCcw, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTr } from "@/lib/i18n/admin-client";

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4];

/**
 * Answer-page viewer for marking: zoom (buttons, +/−, Ctrl/⌘ + wheel),
 * rotate in 90° steps (R / Shift+R), pan by scrolling or dragging, and
 * page arrows (← →). Rotation is remembered per page.
 */
export function PhotoViewer({ urls }: { urls: string[] }) {
  const tr = useTr();
  const [page, setPage] = useState(0);
  const [zoomIdx, setZoomIdx] = useState(2);
  const [rotation, setRotation] = useState<Record<number, number>>({});
  const [drag, setDrag] = useState<{ x: number; y: number; left: number; top: number } | null>(null);
  const zoom = ZOOMS[zoomIdx];
  const rot = rotation[page] ?? 0;
  const sideways = rot % 180 !== 0;

  const rotate = (d: 90 | -90) => setRotation((r) => ({ ...r, [page]: ((r[page] ?? 0) + d + 360) % 360 }));
  const zoomBy = (d: 1 | -1) => setZoomIdx((i) => Math.min(ZOOMS.length - 1, Math.max(0, i + d)));

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.target as HTMLElement).closest("input, textarea")) return;
      if (e.key === "+" || e.key === "=") zoomBy(1);
      else if (e.key === "-") zoomBy(-1);
      else if (e.key === "0") setZoomIdx(2);
      else if (e.key.toLowerCase() === "r") setRotation((r) => ({ ...r, [page]: ((r[page] ?? 0) + (e.shiftKey ? -90 : 90) + 360) % 360 }));
      else if (e.key === "ArrowRight") setPage((p) => Math.min(urls.length - 1, p + 1));
      else if (e.key === "ArrowLeft") setPage((p) => Math.max(0, p - 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, urls.length]);

  if (urls.length === 0) return <p className="text-sm text-muted-foreground">{tr("No pages.")}</p>;

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border bg-card">
      <div className="flex items-center justify-between border-b px-1 py-1 sm:justify-start sm:gap-1 sm:px-2">
        <Button variant="ghost" size="icon" onClick={() => setPage((p) => p - 1)} disabled={page === 0} aria-label={tr("Previous page")}><ChevronLeft /></Button>
        <span className="text-center sm:min-w-20 text-sm tabular-nums">{tr("Page {n} / {total}", { n: page + 1, total: urls.length })}</span>
        <Button variant="ghost" size="icon" onClick={() => setPage((p) => p + 1)} disabled={page === urls.length - 1} aria-label={tr("Next page")}><ChevronRight /></Button>
        <span className="mx-1 hidden h-5 w-px bg-border sm:block" />
        <Button variant="ghost" size="icon" onClick={() => zoomBy(-1)} disabled={zoomIdx === 0} aria-label={tr("Zoom out")}><ZoomOut /></Button>
        <span className="hidden w-12 text-center sm:block text-sm tabular-nums">{Math.round(zoom * 100)}%</span>
        <Button variant="ghost" size="icon" onClick={() => zoomBy(1)} disabled={zoomIdx === ZOOMS.length - 1} aria-label={tr("Zoom in")}><ZoomIn /></Button>
        <Button variant="ghost" size="icon" className="max-sm:hidden" onClick={() => setZoomIdx(2)} aria-label={tr("Fit")}><Maximize /></Button>
        <span className="mx-1 hidden h-5 w-px bg-border sm:block" />
        <Button variant="ghost" size="icon" className="max-sm:hidden" onClick={() => rotate(-90)} aria-label={tr("Rotate left")}><RotateCcw /></Button>
        <Button variant="ghost" size="icon" onClick={() => rotate(90)} aria-label={tr("Rotate right")}><RotateCw /></Button>
        <a href={urls[page]} target="_blank" rel="noreferrer" aria-label={tr("Open original")} title={tr("Open original")} className="grid size-9 place-items-center rounded-md hover:bg-accent sm:ml-auto"><ExternalLink className="size-4" /></a>
      </div>

      <div
        className={cn("relative h-[60vh] lg:h-[70vh] overflow-auto bg-muted/60", drag ? "cursor-grabbing" : zoom > 1 && "cursor-grab")}
        onWheel={(e) => {
          if (!e.ctrlKey && !e.metaKey) return;
          e.preventDefault();
          zoomBy(e.deltaY < 0 ? 1 : -1);
        }}
        onPointerDown={(e) => {
          const el = e.currentTarget;
          setDrag({ x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop });
        }}
        onPointerMove={(e) => {
          if (!drag) return;
          e.currentTarget.scrollLeft = drag.left - (e.clientX - drag.x);
          e.currentTarget.scrollTop = drag.top - (e.clientY - drag.y);
        }}
        onPointerUp={() => setDrag(null)}
        onPointerLeave={() => setDrag(null)}
      >
        <div
          className="grid min-h-full min-w-full place-items-center p-4"
          style={{ width: `${zoom * 100}%`, height: sideways ? `${zoom * 100}%` : undefined }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={urls[page]}
            src={urls[page]}
            alt={tr("Answer page {n}", { n: page + 1 })}
            draggable={false}
            className="max-w-full select-none shadow-md transition-transform"
            style={{ transform: `rotate(${rot}deg)`, maxHeight: sideways ? undefined : `calc(${zoom} * (70vh - 2rem))`, maxWidth: sideways ? `calc(${zoom} * (70vh - 2rem))` : "100%" }}
          />
        </div>
      </div>

      {urls.length > 1 && (
        <div className="flex gap-2 overflow-x-auto border-t p-2">
          {urls.map((u, i) => (
            <button key={u} type="button" onClick={() => setPage(i)} className={cn("shrink-0 overflow-hidden rounded-md border-2", i === page ? "border-primary" : "border-transparent opacity-70 hover:opacity-100")} aria-label={tr("Show page {n}", { n: i + 1 })}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="" className="h-20 w-15 object-cover" />
            </button>
          ))}
        </div>
      )}
      <p className="hidden border-t px-3 py-1.5 lg:block text-xs text-muted-foreground">{tr("Keys: + / − zoom · 0 fit · R rotate · ← → pages · drag to move")}</p>
    </div>
  );
}
