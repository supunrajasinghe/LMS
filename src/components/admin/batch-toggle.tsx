"use client";

import { useTransition } from "react";
import { Switch } from "@/components/ui/switch";
import { toggleBatchAction } from "@/lib/batches/actions";

export function BatchToggle({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Switch
      checked={isActive}
      disabled={pending}
      aria-label={isActive ? "Deactivate batch" : "Activate batch"}
      onCheckedChange={(v) => start(() => toggleBatchAction(id, v))}
    />
  );
}
