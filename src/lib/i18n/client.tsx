"use client";

import { createContext, useCallback, useContext, useEffect } from "react";
import { DICTS, translateMessage, type Dict, type Lang } from ".";

const LangContext = createContext<Lang>("en");
const MessagesContext = createContext<Dict["messages"] | undefined>(undefined);

/** Wraps every area. `messages`: more server messages, looked up before the shared ones (the teacher area, D-53). */
export function I18nProvider({ lang, messages, children }: { lang: Lang; messages?: Dict["messages"]; children: React.ReactNode }) {
  // Moving between areas keeps the root layout, so <html lang> has to follow here.
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return (
    <LangContext.Provider value={lang}>
      <MessagesContext.Provider value={messages}>
        <div lang={lang} className="contents">{children}</div>
      </MessagesContext.Provider>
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
  const own = useContext(MessagesContext);
  return useCallback(
    (m: string | undefined) => {
      const first = own && translateMessage({ ...t, messages: own }, m);
      return first && first !== m ? first : translateMessage(t, m);
    },
    [t, own],
  );
}
