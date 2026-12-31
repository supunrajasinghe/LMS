"use client";

import { createContext, useCallback, useContext } from "react";
import { DICTS, translateMessage, type Dict, type Lang } from ".";

const LangContext = createContext<Lang>("en");

/** Wraps the public pages, the sign-in pages and the student area. Elsewhere useT() is English. */
export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return (
    <LangContext.Provider value={lang}>
      <div lang={lang === "si" ? "si" : "en"} className="contents">{children}</div>
    </LangContext.Provider>
  );
}

export function useLang(): Lang {
  return useContext(LangContext);
}

export function useT(): Dict {
  return DICTS[useLang()];
}

/** Shows a known English server message in the current language. */
export function useMessage(): (message: string | undefined) => string | undefined {
  const t = useT();
  return useCallback((m: string | undefined) => translateMessage(t, m), [t]);
}
