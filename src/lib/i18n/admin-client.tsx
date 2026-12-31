"use client";

import { adminText, type Tr } from "./admin";
import { adminMessagesSi } from "./admin-messages-si";
import { I18nProvider, useLang } from "./client";
import type { Lang } from ".";

/** `I18nProvider` for the teacher area: its server messages too (D-53). */
export function AdminI18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <I18nProvider lang={lang} messages={lang === "si" ? adminMessagesSi : undefined}>{children}</I18nProvider>;
}

export function useTr(): Tr {
  return adminText(useLang());
}
