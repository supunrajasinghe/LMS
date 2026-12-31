"use client";

import { Languages } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LANG_COOKIE, LANG_COOKIE_AGE } from "@/lib/i18n";
import { saveLangAction } from "@/lib/i18n/actions";
import { useLang, useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** සිංහල / English toggle (D-35): a year-long cookie, the account when signed in (D-52), then a server re-render. */
export function LanguageSwitch({ className }: { className?: string }) {
  const lang = useLang();
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={t.lang.switchAria}
      onClick={() => {
        const next = lang === "si" ? "en" : "si";
        document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=${LANG_COOKIE_AGE}; samesite=lax`;
        start(async () => {
          // The page changes even when the account can't be reached.
          await saveLangAction(next).catch(() => {});
          router.refresh();
        });
      }}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border bg-card px-3 text-sm font-medium text-muted-foreground transition hover:text-foreground disabled:opacity-60",
        className,
      )}
    >
      <Languages className="hidden size-4 sm:block" />
      <span lang={lang === "si" ? "en" : "si"}>{t.lang.switchLabel}</span>
    </button>
  );
}
