"use client";

import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTr } from "@/lib/i18n/admin-client";

/**
 * Marks and the save buttons. On a phone it stays at the bottom of the screen
 * (over the menu), so the answer can be read while the marks are typed.
 */
export function MarkBar({ ready, pending, hasNext, onSave, children }: { ready: boolean; pending: boolean; hasNext: boolean; onSave: (goNext: boolean) => void; children?: React.ReactNode }) {
  const tr = useTr();
  return (
    <div className="flex flex-wrap items-center gap-2 border-t bg-card max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:px-4 max-lg:pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-lg:pt-3 lg:bg-transparent lg:pt-4">
      {children}
      <Button type="submit" disabled={!ready || pending} className="h-12 min-w-0 flex-1 px-2 text-base max-sm:[&:lang(si)]:text-sm">
        {pending && <Loader2 className="animate-spin" />} {hasNext ? tr("Save & next") : tr("Save marks")}
      </Button>
      {hasNext && (
        <Button type="button" variant="outline" onClick={() => onSave(false)} disabled={!ready || pending} className="h-12" aria-label={tr("Save")} title={tr("Save")}>
          <Save />
        </Button>
      )}
    </div>
  );
}
