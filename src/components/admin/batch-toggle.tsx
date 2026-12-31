"use client";

import { useTransition } from "react";
import { Switch } from "@/components/ui/switch";
import { toggleBatchAction } from "@/lib/batches/actions";
import { useTr } from "@/lib/i18n/admin-client";

export function BatchToggle({ id, isActive }: { id: string; isActive: boolean }) {
  const tr = useTr();
  const [pending, start] = useTransition();
  return (
    <Switch
      checked={isActive}
      disabled={pending}
      aria-label={isActive ? tr("Deactivate batch") : tr("Activate batch")}
      onCheckedChange={(v) => start(() => toggleBatchAction(id, v))}
    />
  );
}
