"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Reloads the page's data when a paper opens or its results come out, by the server's clock. */
export function RefreshAt({ at, serverNow }: { at: string; serverNow: string }) {
  const router = useRouter();
  useEffect(() => {
    const wait = new Date(at).getTime() - new Date(serverNow).getTime() + 1000;
    // Longer timers overflow setTimeout; nobody keeps the page open that long.
    if (wait <= 0 || wait > 24 * 3600_000) return;
    const timer = setTimeout(() => router.refresh(), wait);
    return () => clearTimeout(timer);
  }, [at, serverNow, router]);
  return null;
}
