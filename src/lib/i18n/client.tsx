"use client";

import { createContext, useCallback, useContext, useEffect } from "react";
import { DICTS, translateMessage, type Dict, type Lang } from ".";

const LangContext = createContext<Lang>("en");

/** Wraps the public pages, the sign-in pages the student area and (always English) the teacher area. */
export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  // Moving between areas keeps the root layout, so <html lang> has to follow here.
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return (
    <LangContext.Provider value={lang}>
      <div lang={lang} className="contents">{children}</div>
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
